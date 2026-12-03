import { cn } from "@/lib/utils";
import styles from "./marquee.module.css";

/**
 * Bandeau défilant, 100 % CSS (inspiré des « Infinite Marquee » de 21st.dev).
 * Le contenu est dupliqué pour une boucle sans couture ; la copie est masquée
 * aux lecteurs d'écran. Pause au survol ; à l'arrêt si mouvement réduit.
 */
export function Marquee({
  items,
  reverse = false,
  className,
  separator,
  label,
}: {
  items: string[];
  reverse?: boolean;
  className?: string;
  separator?: React.ReactNode;
  label: string;
}) {
  const row = (hidden: boolean) => (
    <ul className={styles.row} aria-hidden={hidden || undefined}>
      {items.map((item) => (
        <li key={item} className={styles.item}>
          <span>{item}</span>
          <span aria-hidden="true" className={styles.separator}>
            {separator}
          </span>
        </li>
      ))}
    </ul>
  );

  return (
    <div className={cn(styles.marquee, reverse && styles.reverse, className)} role="region" aria-label={label}>
      <div className={styles.track}>
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}
