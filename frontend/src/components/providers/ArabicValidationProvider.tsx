"use client";

import { useEffect } from "react";

/**
 * Intercepts native browser HTML5 constraint validation bubbles (e.g. "Please fill out this field")
 * and replaces them with crisp Arabic validation messages across the entire platform.
 */
export function ArabicValidationProvider() {
  useEffect(() => {
    const onInvalid = (e: Event) => {
      const target = e.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null;
      if (!target || typeof target.setCustomValidity !== "function") return;
      const v = target.validity;
      if (!v) return;

      if (v.valueMissing) {
        if (target.tagName === "SELECT") {
          target.setCustomValidity("يرجى اختيار قيمة من القائمة.");
        } else if ((target as HTMLInputElement).type === "checkbox") {
          target.setCustomValidity("يرجى تحديد هذا الخيار للمتابعة.");
        } else {
          target.setCustomValidity("يرجى تعبئة هذا الحقل.");
        }
      } else if (v.typeMismatch) {
        if ((target as HTMLInputElement).type === "email") {
          target.setCustomValidity("يرجى إدخال بريد إلكتروني صحيح.");
        } else if ((target as HTMLInputElement).type === "url") {
          target.setCustomValidity("يرجى إدخال رابط إلكتروني صحيح.");
        } else {
          target.setCustomValidity("القيمة المدخلة غير صحيحة.");
        }
      } else if (v.patternMismatch) {
        target.setCustomValidity("الصيغة المدخلة غير مطابقة للمطلوب.");
      } else if (v.tooShort) {
        target.setCustomValidity(`يجب أن لا يقل النص عن ${(target as HTMLInputElement).minLength} أحرف.`);
      } else if (v.tooLong) {
        target.setCustomValidity(`يجب أن لا يتجاوز النص ${(target as HTMLInputElement).maxLength} حرفاً.`);
      } else if (v.rangeUnderflow) {
        target.setCustomValidity(`القيمة يجب أن تكون ${(target as HTMLInputElement).min} أو أكثر.`);
      } else if (v.rangeOverflow) {
        target.setCustomValidity(`القيمة يجب أن لا تتجاوز ${(target as HTMLInputElement).max}.`);
      } else if (v.badInput) {
        target.setCustomValidity("يرجى إدخال قيمة رقمية صحيحة.");
      }
    };

    const onClear = (e: Event) => {
      const target = e.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null;
      if (target && typeof target.setCustomValidity === "function" && target.validationMessage) {
        target.setCustomValidity("");
      }
    };

    document.addEventListener("invalid", onInvalid, true);
    document.addEventListener("input", onClear, true);
    document.addEventListener("change", onClear, true);
    return () => {
      document.removeEventListener("invalid", onInvalid, true);
      document.removeEventListener("input", onClear, true);
      document.removeEventListener("change", onClear, true);
    };
  }, []);

  return null;
}
