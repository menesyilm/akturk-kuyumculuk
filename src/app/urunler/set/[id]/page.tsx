import CatalogProductRoute, { catalogProductMetadata, type CatalogRouteProps } from '@/components/CatalogProductRoute';

export function generateMetadata(props: CatalogRouteProps) {
  return catalogProductMetadata('set', props);
}

export default function Page(props: CatalogRouteProps) {
  return <CatalogProductRoute collection="set" {...props} />;
}
