import { ListeEnvois } from "@/components/gestion/envois";
import { PageGestion } from "@/components/gestion/page";

export default function Page() {
  return (
    <PageGestion onglet="envois">
      <ListeEnvois />
    </PageGestion>
  );
}
