// 云端配置（Supabase）
// 填好 url 之后，网页会自动走 Supabase 云函数；留空则走本地 Node 服务。
window.CLOUD = Object.assign({
  // 例：https://abcdefghijkl.supabase.co
  supabaseUrl: 'https://eqbutzdxkhcrtpvvszyr.supabase.co',
  // 这一段是"可公开"的 key，放在网页里没问题
  supabaseAnonKey: 'sb_publishable_t1lEt92VHAbbsb6YCdsiBA_0M_hfpXC',
  // 分享出去的公网地址（部署到 Netlify 后填站点地址；留空则用当前域名）
  publicUrl: 'https://znnnnc.github.io'
}, window.CLOUD || {});
