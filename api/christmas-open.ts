export const config = {
  runtime: 'nodejs',
};

const TARGET_RECIPIENT = 'tranduyduc9679@gmail.com';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        return res.status(400).json({ success: false, error: 'Dữ liệu JSON không hợp lệ' });
      }
    }

    const { guestName, slug, pageUrl, device } = body || {};

    const cleanGuestName =
      typeof guestName === 'string' && guestName.trim()
        ? guestName.trim().slice(0, 200)
        : 'Khách ghé thăm (không rõ slug)';
    const cleanSlug = typeof slug === 'string' ? slug.trim().slice(0, 120) : '';
    const cleanUrl = typeof pageUrl === 'string' ? pageUrl.trim().slice(0, 500) : '';
    const cleanDevice = typeof device === 'string' ? device.trim().slice(0, 200) : '';
    const userAgent =
      typeof req.headers?.['user-agent'] === 'string'
        ? req.headers['user-agent'].slice(0, 300)
        : '';
    const timestamp = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });

    const apiKey1 = process.env.RESEND_API_KEY_1 || process.env.RESEND_API_KEY;
    const emailFrom = process.env.EMAIL_FROM || 'onboarding@resend.dev';

    if (!apiKey1) {
      return res.status(500).json({
        success: false,
        error: 'Chưa cấu hình RESEND_API_KEY_1 trên server.',
        missingEnv: 'RESEND_API_KEY_1',
      });
    }

    const subject = `[Christmas Wonderland] ${cleanGuestName} đã bấm Discover Our Memories ✨`;

    const emailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; color: #1b2c27; background-color: #f0f5f3; margin: 0; padding: 20px; }
          .container { max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(7, 28, 25, 0.14); border: 1px solid #cfe0da; }
          .header { background: linear-gradient(135deg, #071c19, #103c32); padding: 28px 24px; text-align: center; color: #fff4dc; border-bottom: 3px solid #e8c982; }
          .header h1 { margin: 0 0 6px 0; font-size: 20px; font-weight: 700; letter-spacing: 0.4px; }
          .header p { margin: 0; font-size: 13px; color: #e8c982; letter-spacing: 0.8px; }
          .content { padding: 24px; }
          .badge { display: inline-block; padding: 6px 14px; border-radius: 20px; font-weight: 600; font-size: 13px; margin-bottom: 18px; background: #fef8e7; color: #7a5816; border: 1px solid #e8c982; }
          .field { margin-bottom: 14px; }
          .field-label { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #56736a; font-weight: 600; margin-bottom: 3px; }
          .field-value { font-size: 15px; color: #0b241f; font-weight: 500; word-break: break-word; }
          .footer { padding: 14px 24px; background: #f3f7f5; text-align: center; font-size: 12px; color: #56736a; border-top: 1px dashed #cfe0da; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🎄 Thông báo mở Christmas Memory Wonderland</h1>
            <p>A Year of Beautiful Moments</p>
          </div>
          <div class="content">
            <div style="text-align: center;">
              <span class="badge">Đã bấm "Discover Our Memories ✨"</span>
            </div>

            <div class="field">
              <div class="field-label">Người xem</div>
              <div class="field-value">${escapeHtml(cleanGuestName)}${cleanSlug ? ` <span style="font-size: 13px; color: #56736a;">(slug: ${escapeHtml(cleanSlug)})</span>` : ''}</div>
            </div>

            <div class="field">
              <div class="field-label">Thời gian mở</div>
              <div class="field-value">${escapeHtml(timestamp)}</div>
            </div>

            ${cleanDevice ? `
            <div class="field">
              <div class="field-label">Thiết bị</div>
              <div class="field-value" style="font-size: 14px;">${escapeHtml(cleanDevice)}</div>
            </div>` : ''}

            ${cleanUrl ? `
            <div class="field">
              <div class="field-label">Đường dẫn truy cập</div>
              <div class="field-value" style="font-size: 13px; color: #103c32;">${escapeHtml(cleanUrl)}</div>
            </div>` : ''}

            ${userAgent ? `
            <div class="field">
              <div class="field-label">Trình duyệt (User-Agent)</div>
              <div class="field-value" style="font-size: 12px; color: #56736a;">${escapeHtml(userAgent)}</div>
            </div>` : ''}
          </div>
          <div class="footer">
            Email tự động chỉ gửi riêng tới ${TARGET_RECIPIENT}.
          </div>
        </div>
      </body>
      </html>
    `;

    // Dispatch ONLY to tranduyduc9679@gmail.com using RESEND_API_KEY_1
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey1}`,
      },
      body: JSON.stringify({
        from: `Christmas Wonderland <${emailFrom}>`,
        to: [TARGET_RECIPIENT],
        subject,
        html: emailHtml,
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return res.status(502).json({
        success: false,
        error: data?.message || response.statusText,
      });
    }

    return res.status(200).json({
      success: true,
      recipient: TARGET_RECIPIENT,
      id: data?.id,
    });
  } catch (error: any) {
    console.error('Server error in /api/christmas-open:', error);
    return res.status(500).json({
      success: false,
      error: error?.message || 'Lỗi server gửi thông báo Christmas',
    });
  }
}
