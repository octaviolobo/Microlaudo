import { useEffect, useState } from 'react';
import { Platform, useWindowDimensions } from 'react-native';

// Abaixo disso a web usa o layout de celular (calendário estilo iPhone em cartão).
export const DESKTOP_MIN_WIDTH = 768;

function hasFinePointer(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  // "fine" = mouse ou trackpad. Celular e tablet só com toque dão "coarse".
  return window.matchMedia('(pointer: fine)').matches;
}

/**
 * true só na web aberta num computador: tela larga E mouse/trackpad. Celular e
 * tablet (toque), ou a janela estreita, dão false. No app nativo é sempre false.
 * Acompanha a janela ao vivo (redimensionar, girar o tablet, ligar um mouse).
 */
export function useDesktopWeb(): boolean {
  const { width } = useWindowDimensions();
  const [finePointer, setFinePointer] = useState(() =>
    Platform.OS === 'web' ? hasFinePointer() : false,
  );

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.matchMedia) return;
    const query = window.matchMedia('(pointer: fine)');
    const update = () => setFinePointer(query.matches);
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);

  return Platform.OS === 'web' && finePointer && width >= DESKTOP_MIN_WIDTH;
}
