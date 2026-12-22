import { AVATAR_BGS } from "@/lib/avatars";
import styles from "./Avatar.module.css";

export default function Avatar({ id, bg, size = 64 }: { id: string; bg: string; size?: number }) {
  const c = AVATAR_BGS.find((x) => x.id === bg) ?? AVATAR_BGS[0];
  return (
    <span className={styles.av} style={{ width: size, height: size, background: `linear-gradient(160deg,${c.a},${c.b})` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/avatars/${id}.svg`} alt="" width={size} height={size} draggable={false} />
    </span>
  );
}
