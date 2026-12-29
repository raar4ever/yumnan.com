# Yumnan Engineering & UX Copy Guidelines

Before creating or modifying any frontend screen, drawer, modal, card, or form, follow [UX_COPY_RULES.md](./UX_COPY_RULES.md):

1. **Admin screens:** Title only — no subtitle/description beneath page titles, cards, drawers, or section headers.
2. **Explanations behind `HelpTip` (`؟`):** Put necessary explanations inside `<HelpTip />` only. Exceptions allowed inline: legal declarations, test-mode banners, privacy scope notices, file type/size constraints, data freshness timestamps, and irreversible-action warnings.
3. **Forms:** Never write «اختياري» / «(اختياري)» / «Optional». Mark required fields with `*` only and include one top legend line: `الحقول المعلّمة بـ * إلزامية`.
4. **Validation & format hints:** Put format hints in `placeholder` (never in field labels). Show red validation errors only after field touch (`onBlur`/`onChange`) or submit attempt — never on initial open.
5. **Marketing pages:** Marketing copy is exempt, but marketing forms follow the form rules above.
