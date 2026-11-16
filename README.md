# Türkçe Kelime Listesi Güvenli Şifre Oluşturucu

> ⚠️ **BU DEPO ARŞİVLENMİŞTİR / ARTIK KULLANILMAMAKTADIR**
> 
> Bu projenin tüm kelime listesi, algoritması ve API işlevleri ana web sitesine ([keremkuyucu.com.tr](https://keremkuyucu.com.tr)) taşınmış ve entegre edilmiştir. Bu repository üzerinde aktif geliştirme yapılmamaktadır.
> 
> Güncel API kullanımı için:
> - **Endpoint:** `POST https://keremkuyucu.com.tr/api/generate-password`
> - **Genel Kullanım:** Dakikada 60 istek limiti (IP bazlı)
> - **Sınırsız Erişim:** `Authorization: Bearer <JWT_TOKEN>` başlığı ile limitsiz
>
> Yönetim arayüzü ve şifre üretici aracı doğrudan [keremkuyucu.com.tr](https://keremkuyucu.com.tr) admin paneline dahil edilmiştir.

---

### Proje Özeti (Referans)
- 3 - 10 harfli 20.000'den fazla Türkçe kelimeden güvenli, akılda kalıcı şifreler üretimi
- Ayarlanabilir kelime sayısı, harf uzunlukları ve ayırıcı karakter seçenekleri
- Parola entropisi ve güvenlik seviyesi puanlaması
