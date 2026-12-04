import CatalogProductRoute, { catalogProductMetadata, type CatalogRouteProps } from '@/components/CatalogProductRoute';

export function generateMetadata(props: CatalogRouteProps) {
  return catalogProductMetadata('yuzukvekupe', props);
}

export default function Page(props: CatalogRouteProps) {
  return <CatalogProductRoute collection="yuzukvekupe" {...props} />;
}
