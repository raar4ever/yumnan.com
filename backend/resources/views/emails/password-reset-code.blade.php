<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>رمز التحقق وإعادة تعيين كلمة المرور — منصة يمنان</title>
</head>
<body style="margin:0;padding:0;background-color:#F7F9FC;font-family:'Segoe UI',Tahoma,Arial,sans-serif;direction:rtl;text-align:right;color:#0F172A;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F7F9FC;padding:32px 16px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#FFFFFF;border-radius:16px;border:1px solid #E2E8F0;overflow:hidden;">
                    <tr>
                        <td style="background-color:#FFFFFF;padding:28px 32px 20px;border-bottom:1px solid #F1F5F9;text-align:center;">
                            <img src="{{ $logoUrl }}" alt="منصة يمنان" style="height:48px;width:auto;display:inline-block;" />
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:32px;">
                            <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#1A365D;">
                                رمز التحقق لإعادة تعيين كلمة المرور
                            </h1>
                            <p style="margin:0 0 20px;font-size:14px;line-height:1.8;color:#475569;">
                                مرحباً {{ $userName }}،<br>
                                تلقّينا طلباً لإعادة تعيين كلمة المرور لحسابك في <strong>منصة يمنان</strong>. استخدم رمز التحقق التالي لإكمال العملية:
                            </p>
                            <div style="background-color:#F8FAFC;border:1px solid #CBD5E1;border-radius:12px;padding:20px;text-align:center;margin:24px 0;">
                                <div style="font-size:32px;font-weight:900;letter-spacing:10px;color:#1A365D;font-family:'Courier New',monospace;direction:ltr;">
                                    {{ $code }}
                                </div>
                                <div style="font-size:12px;color:#64748B;margin-top:8px;">
                                    صالح لمدة 15 دقيقة فقط
                                </div>
                            </div>
                            <p style="margin:0;font-size:13px;line-height:1.7;color:#64748B;">
                                إذا لم تقم بهذا الطلب، يمكنك تجاهل هذه الرسالة بأمان ولن يطرأ أي تغيير على حسابك.
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="background-color:#F8FAFC;padding:20px 32px;border-top:1px solid #E2E8F0;text-align:center;">
                            <p style="margin:0 0 6px;font-size:12px;color:#64748B;">
                                للدعم الفني: <a href="mailto:info@yumnan.com" style="color:#059669;text-decoration:none;font-weight:600;">info@yumnan.com</a>
                            </p>
                            <p style="margin:0;font-size:11px;color:#94A3B8;">
                                إحدى مبادرات شركة فلك القوت (الرقم الموحد: 7055666817)
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
