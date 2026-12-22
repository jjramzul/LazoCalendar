import Link from "next/link";
import styles from "./EstanteriaBanner.module.css";

/** Acceso a la estantería desde el perfil: la colección de regalos que te dan. */
export default function EstanteriaBanner() {
  return (
    <Link href="/estanteria" className={styles.card}>
      <em className={styles.tag}>Tu colección</em>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/3d/gift_red.png" alt="" width={44} height={44} draggable={false} />
      <span>
        <b>Aquí viven los regalos que te dan</b>
        <small>Colecciónalos y míralos crecer en tu estantería</small>
      </span>
    </Link>
  );
}
