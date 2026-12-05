# İz: alışkanlık kazanma uygulaması

> Her tekrar beyninde bir iz bırakır.

## Telefonda denemek (Expo Go ile)

1. Telefonuna **Expo Go** uygulamasını indir (App Store / Google Play).
2. Bilgisayarına **Node.js** kur: https://nodejs.org (LTS sürümü).
3. Bu klasörü (`iz`) zip'ten çıkar, içinde bir terminal aç ve şunları yaz:
   ```
   npm install
   npx expo start
   ```
4. Ekranda bir QR kod çıkacak.
   - **iPhone:** Kamera uygulamasıyla QR'ı okut.
   - **Android:** Expo Go'yu aç, "Scan QR code" ile okut.
5. Telefon ile bilgisayar aynı Wi-Fi'da değilse `npx expo start --tunnel` kullan.

## Neler var?
- **Bilgilendirme:** Sunumdan uyarlanmış 5 sahnelik, video tadında kısa anlatım.
- **Alışkanlık tanımlama:** ne, ne sıklıkla (günlük/haftalık/aylık), **neden**, ne zaman hatırlatılsın.
- **Hatırlatıcılar:** Kendi yazdığın "neden" cümlesiyle gelir. Dönemi "Tamamladım" diye işaretleyene kadar
  ara ara gelir; işaretleyince o dönem boyunca susar. Günde en fazla 2 dokunuş.
- **Yol görseli:** Her tekrar yolu uzatır ve kalınlaştırır (hedef: günlükte 66 tekrar).

## Teknik notlar
- Expo SDK 58, React Native, TypeScript. Veriler telefonda saklanır (AsyncStorage), sunucu yok.
- Bildirimler cihaz içi (local) planlanır: `src/notifications.ts`.
- Gerçek bir sunum videosu eklemek istersen `src/screens/IntroScreen.tsx` içine `expo-video` ile eklenebilir.
- Mağazaya çıkış için: `npx eas-cli build` (Expo hesabı gerekir).
