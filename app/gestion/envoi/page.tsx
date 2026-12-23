import { PageGestion } from "@/components/gestion/page";
import { PageEnvoi } from "@/components/gestion/preparer";

export default function EnvoiPage() {
  return (
    <PageGestion onglet="offres">
      <PageEnvoi />
    </PageGestion>
  );
}
