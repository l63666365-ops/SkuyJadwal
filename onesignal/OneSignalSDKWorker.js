// ═══════════════════════════════════════════════════════════════════════════
//  SkuyJadwal - service worker OneSignal
//
//  Tambahan kecil di atas baris importScripts bawaan OneSignal: kalau Worker server
//  mengirim push "tugas ini dihapus" (membawa data skuy_hapus=<topic tugas>), notif
//  tugas itu di HP DITUTUP, tanpa menampilkan apa pun ke siswa.
//
//  Aman buat notif lain: push yang gak membawa penanda skuy_hapus sama sekali gak
//  disentuh, langsung diurus OneSignal seperti biasa.
//
//  Kenapa ada notif kosong sesaat: Chrome mewajibkan SETIAP push menghasilkan notif.
//  Kalau enggak, Chrome menampilkan sendiri "Situs ini diperbarui di latar belakang".
//  Jadi kita tampilkan notif kosong (tanpa suara), lalu ditutup.
//
//  Versi hapus-2 (perbaikan dari v4):
//   1. TAG notif asli. OneSignal memakai MD5 dari topic ("tugas-<id>") sebagai tag notif di HP,
//      bukan topic-nya langsung. Dulu penutup mencari tag "tugas-<id>" yang gak pernah ada, jadi
//      cuma mengandalkan pencocokan isi. Sekarang notif kosong dikasih tag asli itu, jadi dia
//      LANGSUNG menimpa notif tugasnya, dan menutup satu notif kosong = dua-duanya hilang.
//   2. PENCOCOKAN ISI diperketat. Dulu cukup "awalan sama", jadi menghapus tugas "Tes" ikut
//      menutup notif tugas "Tes 456". Sekarang teks pendek harus persis sama.
//   3. NOTIF KOSONG YANG NYANGKUT. Di Android, close() yang dipanggil sebelum notifnya benar-benar
//      muncul diabaikan, padahal daftar di Chrome sudah menganggapnya tertutup, jadi notif kosong
//      muncul belakangan dan gak pernah bisa ditutup lagi. Sekarang objek notifnya disimpan dan
//      close() diulang beberapa kali selama ~10 detik, jadi yang muncul terlambat tetap kena.
// ═══════════════════════════════════════════════════════════════════════════

// MD5 (dipakai buat menghitung tag notif asli OneSignal dari topic-nya).
function md5(str) {
    function add(x, y) { return (x + y) | 0; }
    function rol(n, c) { return (n << c) | (n >>> (32 - c)); }
    function cmn(q, a, b, x, s, t) { return add(rol(add(add(a, q), add(x, t)), s), b); }
    function ff(a, b, c, d, x, s, t) { return cmn((b & c) | (~b & d), a, b, x, s, t); }
    function gg(a, b, c, d, x, s, t) { return cmn((b & d) | (c & ~d), a, b, x, s, t); }
    function hh(a, b, c, d, x, s, t) { return cmn(b ^ c ^ d, a, b, x, s, t); }
    function ii(a, b, c, d, x, s, t) { return cmn(c ^ (b | ~d), a, b, x, s, t); }

    var bytes = unescape(encodeURIComponent(String(str)));
    var n = bytes.length;
    var total = (((n + 8) >> 6) + 1) * 16;
    var x = new Array(total);
    for (var z = 0; z < total; z++) x[z] = 0;
    for (var i = 0; i < n; i++) x[i >> 2] |= bytes.charCodeAt(i) << ((i % 4) * 8);
    x[n >> 2] |= 0x80 << ((n % 4) * 8);
    x[total - 2] = n * 8;

    var a = 1732584193, b = -271733879, c = -1732584194, d = 271733878;
    for (var k = 0; k < total; k += 16) {
        var oa = a, ob = b, oc = c, od = d;
        a = ff(a, b, c, d, x[k], 7, -680876936); d = ff(d, a, b, c, x[k + 1], 12, -389564586);
        c = ff(c, d, a, b, x[k + 2], 17, 606105819); b = ff(b, c, d, a, x[k + 3], 22, -1044525330);
        a = ff(a, b, c, d, x[k + 4], 7, -176418897); d = ff(d, a, b, c, x[k + 5], 12, 1200080426);
        c = ff(c, d, a, b, x[k + 6], 17, -1473231341); b = ff(b, c, d, a, x[k + 7], 22, -45705983);
        a = ff(a, b, c, d, x[k + 8], 7, 1770035416); d = ff(d, a, b, c, x[k + 9], 12, -1958414417);
        c = ff(c, d, a, b, x[k + 10], 17, -42063); b = ff(b, c, d, a, x[k + 11], 22, -1990404162);
        a = ff(a, b, c, d, x[k + 12], 7, 1804603682); d = ff(d, a, b, c, x[k + 13], 12, -40341101);
        c = ff(c, d, a, b, x[k + 14], 17, -1502002290); b = ff(b, c, d, a, x[k + 15], 22, 1236535329);

        a = gg(a, b, c, d, x[k + 1], 5, -165796510); d = gg(d, a, b, c, x[k + 6], 9, -1069501632);
        c = gg(c, d, a, b, x[k + 11], 14, 643717713); b = gg(b, c, d, a, x[k], 20, -373897302);
        a = gg(a, b, c, d, x[k + 5], 5, -701558691); d = gg(d, a, b, c, x[k + 10], 9, 38016083);
        c = gg(c, d, a, b, x[k + 15], 14, -660478335); b = gg(b, c, d, a, x[k + 4], 20, -405537848);
        a = gg(a, b, c, d, x[k + 9], 5, 568446438); d = gg(d, a, b, c, x[k + 14], 9, -1019803690);
        c = gg(c, d, a, b, x[k + 3], 14, -187363961); b = gg(b, c, d, a, x[k + 8], 20, 1163531501);
        a = gg(a, b, c, d, x[k + 13], 5, -1444681467); d = gg(d, a, b, c, x[k + 2], 9, -51403784);
        c = gg(c, d, a, b, x[k + 7], 14, 1735328473); b = gg(b, c, d, a, x[k + 12], 20, -1926607734);

        a = hh(a, b, c, d, x[k + 5], 4, -378558); d = hh(d, a, b, c, x[k + 8], 11, -2022574463);
        c = hh(c, d, a, b, x[k + 11], 16, 1839030562); b = hh(b, c, d, a, x[k + 14], 23, -35309556);
        a = hh(a, b, c, d, x[k + 1], 4, -1530992060); d = hh(d, a, b, c, x[k + 4], 11, 1272893353);
        c = hh(c, d, a, b, x[k + 7], 16, -155497632); b = hh(b, c, d, a, x[k + 10], 23, -1094730640);
        a = hh(a, b, c, d, x[k + 13], 4, 681279174); d = hh(d, a, b, c, x[k], 11, -358537222);
        c = hh(c, d, a, b, x[k + 3], 16, -722521979); b = hh(b, c, d, a, x[k + 6], 23, 76029189);
        a = hh(a, b, c, d, x[k + 9], 4, -640364487); d = hh(d, a, b, c, x[k + 12], 11, -421815835);
        c = hh(c, d, a, b, x[k + 15], 16, 530742520); b = hh(b, c, d, a, x[k + 2], 23, -995338651);

        a = ii(a, b, c, d, x[k], 6, -198630844); d = ii(d, a, b, c, x[k + 7], 10, 1126891415);
        c = ii(c, d, a, b, x[k + 14], 15, -1416354905); b = ii(b, c, d, a, x[k + 5], 21, -57434055);
        a = ii(a, b, c, d, x[k + 12], 6, 1700485571); d = ii(d, a, b, c, x[k + 3], 10, -1894986606);
        c = ii(c, d, a, b, x[k + 10], 15, -1051523); b = ii(b, c, d, a, x[k + 1], 21, -2054922799);
        a = ii(a, b, c, d, x[k + 8], 6, 1873313359); d = ii(d, a, b, c, x[k + 15], 10, -30611744);
        c = ii(c, d, a, b, x[k + 6], 15, -1560198380); b = ii(b, c, d, a, x[k + 13], 21, 1309151649);
        a = ii(a, b, c, d, x[k + 4], 6, -145523070); d = ii(d, a, b, c, x[k + 11], 10, -1120210379);
        c = ii(c, d, a, b, x[k + 2], 15, 718787259); b = ii(b, c, d, a, x[k + 9], 21, -343485551);

        a = add(a, oa); b = add(b, ob); c = add(c, oc); d = add(d, od);
    }
    var hex = '';
    [a, b, c, d].forEach(function (v) {
        for (var j = 0; j < 4; j++) hex += ('0' + ((v >> (j * 8)) & 255).toString(16)).slice(-2);
    });
    return hex;
}

// Langsung aktif begitu terpasang (gak nunggu semua tab ditutup).
self.addEventListener('install', function () { self.skipWaiting(); });

// TAMBAHAN: Pas service worker aktif (misal: app dibuka setelah lama ditutup), cek apa ada
// notif "hapus" yang nyangkut dan belum diproses. Ini backup kalau push event-nya telat.
self.addEventListener('activate', function (event) {
    event.waitUntil(
        self.clients.claim().then(function () {
            // Proses notif "hapus" yang mungkin nyangkut (kalau ada)
            return self.registration.getNotifications().then(function (notifs) {
                // Tutup notif kosong yang nyangkut (judul cuma spasi)
                notifs.forEach(function (n) {
                    if (n.title && n.title.trim() === '') {
                        try { n.close(); } catch (e) {}
                    }
                });
            });
        })
    );
});

self.addEventListener('push', function (event) {
    var topic = '';
    var teks = '';
    try {
        teks = event.data ? event.data.text() : '';
        // Dibaca dari teks mentah supaya gak tergantung struktur payload OneSignal.
        var m = /"skuy_hapus"\s*:\s*"([A-Za-z0-9_-]{1,80})"/.exec(teks);
        if (!m) return;                    // push biasa -> biarkan OneSignal yang urus
        topic = m[1];
    } catch (e) {
        return;                            // gak bisa dibaca -> biarkan OneSignal yang urus
    }

    // Dari sini: ini push "hapus". Cegah OneSignal ikut menampilkannya.
    event.stopImmediatePropagation();
    
    // DEBUG: Log push "hapus" diterima
    console.log('[SkuyJadwal] Push hapus diterima, topic:', topic);

    // Isi tugas yang dihapus (sama dengan isi notif "Tugas baru"-nya), buat cadangan pencocokan.
    var isi = '';
    try { var j = JSON.parse(teks); isi = String(j.alert || j.body || ''); } catch (e) { }

    var tagAsli = '';                      // tag yang dipakai OneSignal di HP = MD5 dari topic
    try { tagAsli = md5(topic); } catch (e) { }
    
    console.log('[SkuyJadwal] Tag asli (MD5):', tagAsli, '| Isi notif:', isi.slice(0, 50));

    event.waitUntil((async function () {
        function tunggu(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
        function rapikan(s) { return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase(); }
        // Notif kosong buatan kita sendiri (judul cuma spasi). Judul asli notif tugas selalu ada isinya.
        function kosong(n) { return typeof n.title === 'string' && n.title.trim() === ''; }
        // Cadangan kalau tag-nya gak cocok: isi notif tugas yang sama. Teks pendek harus PERSIS sama
        // (biar "Tes" gak menutup "Tes 456"); teks panjang boleh beda di ujung (kepotong "…").
        function samaIsi(n) {
            if (!/tugas/i.test(String(n.title || ''))) return false;
            var a = rapikan(isi), b = rapikan(n.body);
            if (a.length < 3 || b.length < 3) return false;
            if (a === b) return true;
            var kecil = Math.min(a.length, b.length);
            if (kecil < 12) return false;
            return a.slice(0, kecil) === b.slice(0, kecil);
        }
        function sasaran(n) {
            return kosong(n) || n.tag === topic || (tagAsli && n.tag === tagAsli) || samaIsi(n);
        }

        // STRATEGI BARU: Langsung tutup semua notif yang cocok TANPA bikin notif kosong dulu.
        // Notif kosong malah nyangkut kalau timing-nya gak pas. Langsung brute-force close aja.
        var simpan = [];
        var jadwal = [0, 400, 900, 1500, 2300, 3500, 5000, 7000, 9500, 12000, 15000];
        var mulai = Date.now();
        
        for (var i = 0; i < jadwal.length; i++) {
            await tunggu(Math.max(0, jadwal[i] - (Date.now() - mulai)));
            try {
                var semua = await self.registration.getNotifications();
                console.log('[SkuyJadwal] Iterasi', i, '- Total notif:', semua.length);
                
                // Tambah semua notif yang cocok ke simpanan
                semua.filter(sasaran).forEach(function (n) { 
                    if (simpan.indexOf(n) === -1) {
                        console.log('[SkuyJadwal] Ketemu notif sasaran:', n.title, '| tag:', n.tag);
                        simpan.push(n);
                    }
                });
                
                // Kalau nggak ada notif kosong di simpanan & ada notif tugas yang cocok,
                // bikin notif kosong sekali buat override (tapi langsung di-close di iterasi berikutnya)
                var adaKosong = simpan.some(kosong);
                var adaTugas = simpan.some(function(n) { return !kosong(n); });
                if (!adaKosong && adaTugas && i === 0) {
                    console.log('[SkuyJadwal] Bikin notif kosong pengganti dengan tag:', tagAsli || topic);
                    try {
                        await self.registration.showNotification(' ', {
                            tag: tagAsli || topic,
                            silent: true,
                            renotify: false,
                            requireInteraction: false
                        });
                    } catch (e) { 
                        console.error('[SkuyJadwal] Gagal bikin notif kosong:', e);
                    }
                }
            } catch (e) { 
                console.error('[SkuyJadwal] Error iterasi', i, ':', e);
            }
            
            // Tutup semua notif yang pernah ketemu
            console.log('[SkuyJadwal] Menutup', simpan.length, 'notif...');
            simpan.forEach(function (n) { try { n.close(); } catch (e) { } });
        }
        
        // Final cleanup: tutup lagi semua yang masih nyangkut
        try {
            var sisa = await self.registration.getNotifications();
            console.log('[SkuyJadwal] Final cleanup - sisa notif:', sisa.length);
            sisa.filter(sasaran).forEach(function (n) { 
                console.log('[SkuyJadwal] Tutup sisa:', n.title, '| tag:', n.tag);
                try { n.close(); } catch (e) { } 
            });
        } catch (e) { 
            console.error('[SkuyJadwal] Error final cleanup:', e);
        }
        
        console.log('[SkuyJadwal] Proses hapus selesai');
    })());
});

importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");
