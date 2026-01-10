import { useEffect, useRef, useState } from 'react';

/**
 * Barkod okuyucular genellikle klavye gibi davranır ve karakterleri çok hızlı girer.
 * Sonunda genellikle bir 'Enter' tuşu gönderirler.
 * Bu hook, hızlı tuş girişlerini yakalayarak bir barkod okumasını tespit eder.
 */
export function useBarcodeScanner(onScan: (barcode: string) => void) {
  const buffer = useRef<string>('');
  const lastKeyTime = useRef<number>(0);
  
  // Barkod okuyucu entegrasyonu
  // Barkod okuyucular tuşları çok hızlı gönderir (örn: < 50ms)
  // Bazı eski veya kablosuz okuyucular biraz daha yavaş olabilir, bu yüzden süreyi 100ms'ye çıkardık.
  const TIMEOUT = 100; 

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Eğer bir input alanındaysak (arama kutusu, miktar vb.), engelleme yapmayalım
      // Ancak barkod okuyucu da inputa yazabilir.
      // Global bir dinleyici olduğu için, input focus durumunu kontrol etmek isteyebiliriz.
      // Şimdilik sadece "Enter"a basıldığında buffer doluysa tetikleyelim.
      
      const currentTime = Date.now();
      const timeDiff = currentTime - lastKeyTime.current;

      // Eğer tuşlar arası süre çok fazlaysa, bu muhtemelen manuel giriştir, bufferı temizle
      if (timeDiff > TIMEOUT && buffer.current.length > 0) {
        // Ancak Enter'a basıldıysa ve bufferda bir şeyler varsa, belki de barkod okuyucudur ama yavaş gelmiştir?
        // Genellikle barkod okuyucu sürekli hızlıdır.
        // Manuel girişi bozmamak için bufferı sıfırlıyoruz.
        buffer.current = '';
      }

      lastKeyTime.current = currentTime;

      if (e.key === 'Enter') {
        if (buffer.current.length > 2) { // En az 3 karakterlik barkod
          onScan(buffer.current);
          buffer.current = '';
          // e.preventDefault(); // İsteğe bağlı: Enter'ın varsayılan davranışını engelle (form submit vs.)
        }
      } else if (e.key.length === 1) { // Sadece karakterleri al
        buffer.current += e.key;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onScan]);
}
