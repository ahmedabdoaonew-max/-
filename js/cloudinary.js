/* ============================================================
   ربط الموقع بـ Cloudinary — رفع الصور والفيديوهات من الجهاز مباشرة
   - يضيف زر "رفع من الجهاز" بجانب أي خانة رابط صورة/فيديو في لوحة الأدمن
   - الإعدادات تُقرأ من Firestore (settings/cloudinary) ثم من cloudinary-config.js
   ============================================================ */
(function () {
    'use strict';

    const state = { cfg: null, loading: null };

    function defaults() {
        return Object.assign({ cloudName: '', uploadPreset: '', folder: '' }, window.CLOUDINARY_DEFAULTS || {});
    }

    // تحميل الإعدادات (Firestore يغلب على الملف)
    async function loadConfig(force) {
        if (state.cfg && !force) return state.cfg;
        if (state.loading && !force) return state.loading;
        state.loading = (async () => {
            let cfg = defaults();
            try {
                if (typeof db !== 'undefined') {
                    const snap = await db.collection('settings').doc('cloudinary').get();
                    if (snap.exists) {
                        const d = snap.data() || {};
                        ['cloudName', 'uploadPreset', 'folder'].forEach(k => { if (d[k]) cfg[k] = String(d[k]).trim(); });
                    }
                }
            } catch (e) { console.warn('Cloudinary config load failed', e); }
            state.cfg = cfg;
            return cfg;
        })();
        return state.loading;
    }

    function isReady(cfg) { return !!(cfg && cfg.cloudName && cfg.uploadPreset); }

    // تحسين تلقائي للصور (حجم/صيغة أخف) عبر Cloudinary
    function optimizeImageUrl(url) {
        return url.replace('/image/upload/', '/image/upload/f_auto,q_auto/');
    }

    // رفع ملف — resourceType: image | video | auto
    function upload(file, opts) {
        opts = opts || {};
        return loadConfig().then(cfg => new Promise((resolve, reject) => {
            if (!isReady(cfg)) {
                return reject(new Error('Cloudinary غير مربوط — افتح الإعدادات واكتب Cloud Name و Upload Preset'));
            }
            const type = opts.resourceType || 'auto';
            const form = new FormData();
            form.append('file', file);
            form.append('upload_preset', cfg.uploadPreset);
            if (cfg.folder) form.append('folder', cfg.folder);

            const xhr = new XMLHttpRequest();
            xhr.open('POST', 'https://api.cloudinary.com/v1_1/' + encodeURIComponent(cfg.cloudName) + '/' + type + '/upload');
            xhr.upload.onprogress = e => {
                if (e.lengthComputable && opts.onProgress) opts.onProgress(Math.round(e.loaded / e.total * 100));
            };
            xhr.onload = () => {
                let res = {};
                try { res = JSON.parse(xhr.responseText); } catch (e) {}
                if (xhr.status >= 200 && xhr.status < 300 && res.secure_url) {
                    let url = res.secure_url;
                    if (res.resource_type === 'image') url = optimizeImageUrl(url);
                    resolve({ url: url, raw: res });
                } else {
                    reject(new Error((res.error && res.error.message) || ('فشل الرفع (' + xhr.status + ')')));
                }
            };
            xhr.onerror = () => reject(new Error('مشكلة في الاتصال بالإنترنت'));
            xhr.send(form);
        }));
    }

    // ========== أزرار الرفع بجانب الخانات ==========
    const IMAGE_RE = /(img|image|photo|thumbnail|logo|icon|cover)/i;
    const VIDEO_RE = /^(lecUrl|mediaUrl)$/i;

    function fieldKind(input) {
        const key = input.id || input.name || '';
        if (!key || input.dataset.cldDone) return null;
        if (input.type !== 'text' && input.type !== 'url') return null;
        if (VIDEO_RE.test(key)) return 'video';
        if (IMAGE_RE.test(key)) return 'image';
        return null;
    }

    function toast(msg) { if (typeof showToast === 'function') showToast(msg); else alert(msg); }

    function attach(input, kind) {
        input.dataset.cldDone = '1';
        const wrap = document.createElement('div');
        wrap.className = 'cld-upload-row';
        wrap.style.cssText = 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px;';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = kind === 'video' ? '📤 رفع فيديو من الجهاز' : '📤 رفع صورة من الجهاز';
        btn.style.cssText = 'background:#1B4B8C;color:#fff;border:0;border-radius:8px;padding:8px 14px;cursor:pointer;font-family:inherit;font-size:0.85rem;';

        const status = document.createElement('span');
        status.style.cssText = 'font-size:0.8rem;opacity:.85;';

        const picker = document.createElement('input');
        picker.type = 'file';
        picker.accept = kind === 'video' ? 'video/*,audio/*' : 'image/*';
        picker.style.display = 'none';

        btn.onclick = async () => {
            const cfg = await loadConfig();
            if (!isReady(cfg)) {
                toast('اربط Cloudinary الأول من: الإعدادات ← ربط Cloudinary');
                return;
            }
            picker.click();
        };

        picker.onchange = async () => {
            const file = picker.files && picker.files[0];
            if (!file) return;
            btn.disabled = true;
            status.textContent = 'جاري الرفع... 0%';
            try {
                const out = await upload(file, {
                    resourceType: kind === 'video' ? 'video' : 'image',
                    onProgress: p => { status.textContent = 'جاري الرفع... ' + p + '%'; }
                });
                input.value = out.url;
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));
                status.textContent = '✅ تم الرفع — اضغط حفظ';
            } catch (e) {
                status.textContent = '❌ ' + e.message;
            } finally {
                btn.disabled = false;
                picker.value = '';
            }
        };

        wrap.appendChild(btn); wrap.appendChild(status); wrap.appendChild(picker);
        input.insertAdjacentElement('afterend', wrap);
    }

    function scan(root) {
        (root || document).querySelectorAll('input').forEach(inp => {
            const kind = fieldKind(inp);
            if (kind) attach(inp, kind);
        });
    }

    // ========== كارت الإعدادات في لوحة الأدمن ==========
    async function loadSettingsCard() {
        const nameEl = document.getElementById('cldCloudName');
        if (!nameEl) return;
        const cfg = await loadConfig(true);
        nameEl.value = cfg.cloudName || '';
        document.getElementById('cldPreset').value = cfg.uploadPreset || '';
        document.getElementById('cldFolder').value = cfg.folder || '';
        renderStatus(cfg);
    }

    function renderStatus(cfg) {
        const el = document.getElementById('cldStatus');
        if (!el) return;
        el.textContent = isReady(cfg) ? '🟢 مربوط وجاهز للرفع' : '🔴 غير مربوط';
    }

    window.saveCloudinarySettings = async function (e) {
        if (e) e.preventDefault();
        const data = {
            cloudName: document.getElementById('cldCloudName').value.trim(),
            uploadPreset: document.getElementById('cldPreset').value.trim(),
            folder: document.getElementById('cldFolder').value.trim()
        };
        try {
            await db.collection('settings').doc('cloudinary').set(data, { merge: true });
            state.cfg = Object.assign(defaults(), data);
            state.loading = null;
            renderStatus(state.cfg);
            toast('تم حفظ إعدادات Cloudinary');
        } catch (err) {
            toast('تعذر الحفظ: ' + err.message);
        }
    };

    // اختبار الربط برفع صورة صغيرة جداً
    window.testCloudinary = async function () {
        const out = document.getElementById('cldTestResult');
        out.textContent = 'جاري الاختبار...';
        try {
            state.cfg = null; state.loading = null;
            const px = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
            const blob = await (await fetch(px)).blob();
            const r = await upload(new File([blob], 'test.gif', { type: 'image/gif' }), { resourceType: 'image' });
            out.textContent = '✅ الربط شغال';
            renderStatus(state.cfg);
        } catch (err) {
            out.textContent = '❌ ' + err.message;
        }
    };

    window.CloudinaryUploader = { upload: upload, loadConfig: loadConfig, scan: scan };

    document.addEventListener('DOMContentLoaded', () => {
        scan(document);
        new MutationObserver(muts => {
            muts.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) scan(n); }));
        }).observe(document.body, { childList: true, subtree: true });
        // تحميل بيانات الكارت عند فتح قسم الإعدادات
        document.addEventListener('click', ev => {
            if (ev.target.closest && ev.target.closest('[onclick*="settings"]')) setTimeout(loadSettingsCard, 400);
        });
        setTimeout(loadSettingsCard, 1500);
    });
})();
