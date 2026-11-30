import { Capacitor } from '@capacitor/core';

// Dirección pública de la app web
export const URL_PUBLICA = 'https://parte-personal-pwa.vercel.app';

// Política de privacidad (página pública; Google Play exige que también se pueda abrir desde la app)
export const URL_PRIVACIDAD = `${URL_PUBLICA}/privacidad.html`;

export const esNativo = (): boolean => Capacitor.isNativePlatform();
