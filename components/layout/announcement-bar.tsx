import { Check } from "lucide-react";
import { getTranslations } from "next-intl/server";
import styles from "./announcement-bar.module.css";

/** Barre d'annonce noire tout en haut : 3 arguments cochés (un seul à la fois en mobile). */
export async function AnnouncementBar() {
  const t = await getTranslations("announcement");
  const items = t.raw("items") as string[];

  return (
    <div data-theme="sombre" className={styles.bar} role="region" aria-label={t("label")}>
      <ul className={styles.list}>
        {items.map((item, index) => (
          <li key={item} className={styles.item} style={{ "--i": index } as React.CSSProperties}>
            <Check aria-hidden="true" className="size-4 text-white/80" strokeWidth={2.4} />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
