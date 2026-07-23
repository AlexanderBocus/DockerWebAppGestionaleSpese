import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Riflette l'impostazione di sistema "Riduci movimento" (iOS: Riduci
 * movimento, Android: Rimuovi animazioni). Tutte le animazioni
 * decorative dell'app (press-scale, stagger di ingresso, skeleton pulse,
 * riempimento ProgressBar, swipe-to-action) devono controllare questo
 * hook e ridursi a un semplice fade/nulla quando è true.
 *
 * Parte da `false` e si aggiorna in modo asincrono al valore reale non
 * appena disponibile, poi resta sincronizzata con i cambi a runtime.
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let mounted = true;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (mounted) setReduced(value);
      })
      .catch(() => {
        /* piattaforma senza supporto: resta false */
      });

    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (value) => {
      setReduced(value);
    });

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}
