const SUPABASE_URL = 'https://ipbsnnlmldevhtvfvgcd.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_2S6CSbcdAzR_SKoNr-h82Q_pr1vTydT';

// Inisialisasi client Supabase (menggunakan window.jaySupabase agar tidak bentrok dengan window.supabase dari CDN)
window.jaySupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Helper pencatat riwayat login ke tabel public.login_logs
async function recordLoginLog(identifier, accountType, roleDetail) {
    try {
        await window.jaySupabase.from('login_logs').insert([
            {
                account_identifier: identifier,
                account_type: accountType,
                role_detail: roleDetail,
                device_info: navigator.userAgent.slice(0, 150)
            }
        ]);
    } catch (err) {
        console.error('Gagal mencatat log login:', err);
    }
}