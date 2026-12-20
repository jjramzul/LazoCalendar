import styles from "./StepsBar.module.css";

const ITEMS = ["Tu calendario", "Tus regalos", "Compartir"];

function Check() {
  return <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
}

/** Pasos de crear un calendario: Tu calendario · Tus regalos · Compartir (solo estética, no navega). */
export default function StepsBar({ at }: { at: 0 | 1 | 2 }) {
  return (
    <ol className={styles.steps} aria-label="Pasos para crear tu calendario">
      {ITEMS.map((t, i) => (
        <li key={t} data-on={i === at} data-done={i < at} aria-current={i === at ? "step" : undefined}>
          <b>{i < at ? <Check /> : i + 1}</b><span>{t}</span>
        </li>
      ))}
    </ol>
  );
}
