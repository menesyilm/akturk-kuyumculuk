import { getVercelOidcToken } from '@vercel/oidc';
import { IdentityPoolClient } from 'google-auth-library';
import { certificateFieldPaths, parseCertificate } from '@/lib/certificateRecord';

type FirestoreValue = {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
};

type QueryResult = {
  document?: { name: string; fields?: Record<string, FirestoreValue> };
};

let client: IdentityPoolClient | undefined;

function getClient() {
  if (client) return client;
  const provider = process.env.CERTIFICATE_GCP_IDENTITY_PROVIDER;
  const account = process.env.CERTIFICATE_GCP_SERVICE_ACCOUNT;
  if (!provider || !account) throw new Error('Certificate lookup identity is unavailable');

  const audience = `https://iam.googleapis.com/${provider}`;
  client = new IdentityPoolClient({
    type: 'external_account',
    audience: `//iam.googleapis.com/${provider}`,
    subject_token_type: 'urn:ietf:params:oauth:token-type:jwt',
    token_url: 'https://sts.googleapis.com/v1/token',
    service_account_impersonation_url: `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(account)}:generateAccessToken`,
    scopes: ['https://www.googleapis.com/auth/datastore'],
    subject_token_supplier: { getSubjectToken: () => getVercelOidcToken({ audience }) },
  });
  return client;
}

export async function findCertificateByCode(code: string) {
  const project = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!project) throw new Error('Certificate database project is unavailable');

  const { data } = await getClient().request<QueryResult[]>({
    method: 'POST',
    url: `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(project)}/databases/(default)/documents:runQuery`,
    timeout: 8000,
    data: {
      structuredQuery: {
        select: { fields: certificateFieldPaths.map((fieldPath) => ({ fieldPath })) },
        from: [{ collectionId: 'sertifikalar' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'lookupCodes' },
            op: 'ARRAY_CONTAINS',
            value: { stringValue: code },
          },
        },
        limit: 2,
      },
    },
  });

  const matches = data.flatMap(({ document }) => document ? [document] : []);
  if (matches.length > 1) throw new Error('Certificate code is ambiguous');
  const [document] = matches;
  if (!document) return null;

  const id = document.name.split('/').pop();
  if (!id) throw new Error('Certificate document identity is unavailable');
  const raw = Object.fromEntries(certificateFieldPaths.map((key) => {
    const value = document.fields?.[key];
    return [key, value?.stringValue ?? value?.doubleValue ?? (value?.integerValue === undefined
      ? undefined : Number(value.integerValue))];
  }));
  return parseCertificate(id, raw);
}
