// ═══════════════════════════════════════════════════════════════════════════
//  SkuyJadwal - service worker OneSignal
//
//  Tambahan kecil di atas baris importScripts bawaan OneSignal: kalau Worker server
//  mengirim push "tugas ini dihapus" (membawa data skuy_hapus=<tag notif>), notif
//  tugas itu di HP DITUTUP, tanpa menampilkan apa pun ke siswa.
//
//  Aman buat notif lain: push yang gak membawa penanda skuy_hapus sama sekali gak
//  disentuh, langsung diurus OneSignal seperti biasa. Kalau ada yang gagal di sini,
//  OneSignal tetap menampilkan notif biasa ("Tugas dihapus"), jadi paling jelek
//  siswa masih dapat kabar, bukan notif yang hilang.
//
//  Kenapa ada notif kosong sesaat: Chrome mewajibkan SETIAP push menghasilkan notif.
//  Kalau enggak, Chrome menampilkan sendiri "Situs ini diperbarui di latar belakang".
//  Jadi kita tampilkan notif kosong (tanpa suara) dengan tag yang sama, yang sekalian
//  menimpa notif tugasnya, lalu langsung ditutup.
// ═══════════════════════════════════════════════════════════════════════════

// Versi 2: langsung aktif begitu terpasang (gak nunggu semua tab ditutup).
self.addEventListener('install', function () { self.skipWaiting(); });

self.addEventListener('push', function (event) {
    var tag = '';
    try {
        var teks = event.data ? event.data.text() : '';
        // Dibaca dari teks mentah supaya gak tergantung struktur payload OneSignal.
        var m = /"skuy_hapus"\s*:\s*"([A-Za-z0-9_-]{1,80})"/.exec(teks);
        if (!m) return;                    // push biasa -> biarkan OneSignal yang urus
        tag = m[1];
    } catch (e) {
        return;                            // gak bisa dibaca -> biarkan OneSignal yang urus
    }

    // Dari sini: ini push "hapus". Cegah OneSignal ikut menampilkannya.
    event.stopImmediatePropagation();

    event.waitUntil((async function () {
        try {
            // Menimpa notif tugasnya (tag sama) dengan notif kosong tanpa suara...
            await self.registration.showNotification(' ', {
                tag: tag,
                silent: true,
                renotify: false,
                requireInteraction: false
            });
        } catch (e) { /* tetap lanjut tutup notif yang ada */ }
        try {
            // ...lalu tutup semua notif dengan tag itu.
            var daftar = await self.registration.getNotifications({ tag: tag });
            daftar.forEach(function (n) { n.close(); });
        } catch (e) { }
    })());
});

importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");
