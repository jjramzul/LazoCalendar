import type { RefObject } from "react";
import styles from "./GiftBox.module.css";
import { useThemeImage } from "./Theme";

/**
 * El regalo del diseño (gift_red.png), partido en caja y tapa.
 * Se menea (shake) más fuerte mientras más se desliza (--p) y, al abrirse (opening),
 * la tapa sube y sale un haz de luz.
 */
export default function GiftBox({ boxRef, opening }: { boxRef: RefObject<HTMLDivElement | null>; opening: boolean }) {
  const img = useThemeImage();
  return (
    <div ref={boxRef} className={`${styles.scene} ${opening ? styles.opening : ""}`} aria-hidden="true">
      <div className={styles.beam} />
      <div className={styles.float}>
        <div className={styles.shake}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={`${styles.layer} ${styles.boxClip}`} src={img("gift_red")} alt="" draggable={false} />
          <div className={styles.cut} />
          <div className={styles.lid}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={`${styles.layer} ${styles.lidClip}`} src={img("gift_red")} alt="" draggable={false} />
          </div>
        </div>
      </div>
    </div>
  );
}
