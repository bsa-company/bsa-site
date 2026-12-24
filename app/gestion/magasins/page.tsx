import { PageMagasins } from "@/components/gestion/magasins";
import { PageGestion } from "@/components/gestion/page";

export default function Page() {
  return (
    <PageGestion onglet="magasins">
      <PageMagasins />
    </PageGestion>
  );
}
