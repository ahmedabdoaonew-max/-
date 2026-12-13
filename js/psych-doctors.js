/* ============================================================
   أطباء جلستك النفسية — عرض عام (صورة + اسم + تخصص + زر واتساب)
   يُدار بالكامل من لوحة التحكم (إضافة / تعديل / حذف / ترتيب / تفعيل)
   يستخدم نفس Firebase الموجود في المشروع (js/firebase-config.js)
   ============================================================ */

/* ================= الواجهة العامة (psych-session.html) ================= */
let psychDoctorsState = { list: [] };

// مكان ظهور الدكتور: both = الاتنين | home = الرئيسية فقط | page = صفحة اكتشف الأخصائيين فقط | hidden = مخفي
function psychPlacementOf(d) {
    if (d.active === false) return 'hidden';
    return ['both', 'home', 'page', 'hidden'].includes(d.placement) ? d.placement : 'both';
}

async function psychFetchPublicList(isHome) {
    const snap = await db.collection('psychDoctors').get();
    const allowed = isHome ? ['both', 'home'] : ['both', 'page'];
    return snap.docs.map(d => ({ id: d.id, ...d.data() }))
        .filter(d => allowed.includes(psychPlacementOf(d)))
        .sort((a, b) => (a.order || 0) - (b.order || 0));
}

async function psychInitPublic() {
    const grid = document.getElementById('psychDoctorsGrid');
    if (!grid) return;
    grid.innerHTML = '<p style="text-align:center;grid-column:1/-1;color:var(--text-muted);"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</p>';
    try {
        psychDoctorsState.list = await psychFetchPublicList(!!grid.dataset.home);
    } catch (e) {
        console.error(e);
        grid.innerHTML = '<p style="text-align:center;grid-column:1/-1;color:var(--text-muted);">تعذّر تحميل بيانات الأطباء حالياً.</p>';
        return;
    }
    psychRenderGrid();
}

function psychClamp(v, min, max, def) {
    const n = parseInt(v, 10);
    if (isNaN(n)) return def;
    return Math.min(max, Math.max(min, n));
}

function psychRenderGrid() {
    const grid = document.getElementById('psychDoctorsGrid');
    if (!grid) return;

    if (!psychDoctorsState.list.length) {
        if (grid.dataset.home) { const sec = document.getElementById('homeDoctorsSection'); if (sec) sec.style.display = 'none'; return; }
        grid.innerHTML = '<p style="text-align:center;grid-column:1/-1;color:var(--text-muted);">لا يوجد أطباء متاحون حالياً — يمكن للإدارة إضافتهم من لوحة التحكم.</p>';
        return;
    }

    grid.innerHTML = psychDoctorsState.list.map(d => {
        const cd = psychClamp(d.perRowDesktop, 1, 6, 4);
        const cm = psychClamp(d.perRowMobile, 1, 3, 2);
        const shape = d.shape === 'square' ? 'square' : 'circle';
        return `
        <div class="doctor-card doctor-shape-${shape} ${d.glow === false ? '' : 'doctor-glow'} fade-in" style="--cols-d:${cd};--cols-m:${cm};">
            ${d.photo
                ? `<img class="doctor-photo" src="${d.photo}" alt="${(d.name || '').replace(/"/g, '&quot;')}">`
                : '<div class="doctor-photo-placeholder"><i class="fas fa-user-doctor"></i></div>'}
            <div class="doctor-name">${d.name || ''}</div>
            ${d.role ? `<div class="doctor-role">${d.role}</div>` : ''}
            <a class="doctor-whatsapp-btn" href="https://wa.me/${(d.whatsapp || '').replace(/[^0-9]/g, '')}" target="_blank" rel="noopener">
                <i class="fab fa-whatsapp"></i> تواصل عبر واتساب
            </a>
        </div>`;
    }).join('');
}

document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('psychDoctorsGrid')) psychInitPublic();
});

/* ================= لوحة الإدارة (admin.html) ================= */
let psychDoctorsAdminData = null;

async function renderAdminPsychDoctors() {
    const wrap = document.getElementById('psychDoctorsAdminWrap');
    if (!wrap) return;
    wrap.innerHTML = '<p style="color:var(--admin-text-muted);"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</p>';
    try {
        const snap = await db.collection('psychDoctors').get();
        psychDoctorsAdminData = {
            list: snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.order || 0) - (b.order || 0)),
        };
    } catch (e) {
        console.error(e);
        wrap.innerHTML = '<p style="color:var(--admin-text-muted);">تعذّر تحميل البيانات.</p>';
        return;
    }
    psychRenderAdmin();
}

function psychLayoutFields(d) {
    d = d || {};
    const pl = psychPlacementOf(d);
    const cd = psychClamp(d.perRowDesktop, 1, 6, 4);
    const cm = psychClamp(d.perRowMobile, 1, 3, 2);
    const shape = d.shape === 'square' ? 'square' : 'circle';
    const opts = (max, cur) => Array.from({ length: max }, (_, i) => i + 1)
        .map(n => `<option value="${n}" ${n === cur ? 'selected' : ''}>${n}</option>`).join('');
    return `
        <div class="form-group" style="grid-column:1/-1;"><label>مكان الظهور</label>
            <select name="placement">
                <option value="both" ${pl === 'both' ? 'selected' : ''}>الصفحة الرئيسية + صفحة اكتشف الأخصائيين (الاتنين)</option>
                <option value="home" ${pl === 'home' ? 'selected' : ''}>الصفحة الرئيسية فقط</option>
                <option value="page" ${pl === 'page' ? 'selected' : ''}>صفحة اكتشف الأخصائيين فقط</option>
                <option value="hidden" ${pl === 'hidden' ? 'selected' : ''}>مخفي (بدون حذف)</option>
            </select>
        </div>
        <div class="form-group"><label>عدد الأطباء في الصف (كمبيوتر)</label>
            <select name="perRowDesktop">${opts(6, cd)}</select></div>
        <div class="form-group"><label>عدد الأطباء في الصف (موبايل)</label>
            <select name="perRowMobile">${opts(3, cm)}</select></div>
        <div class="form-group" style="grid-column:1/-1;"><label>شكل الصورة</label>
            <select name="shape">
                <option value="circle" ${shape === 'circle' ? 'selected' : ''}>دائري ⭕</option>
                <option value="square" ${shape === 'square' ? 'selected' : ''}>مربع ⬜</option>
            </select>
            <small style="display:block;margin-top:6px;opacity:.7;">المقاسات بتتظبط تلقائي حسب عدد الأطباء في الصف.</small>
        </div>
        <div class="form-group" style="grid-column:1/-1;">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
                <input type="checkbox" name="glow" ${d.glow === false ? '' : 'checked'}>
                ظل أزرق مضيء حول كارت الدكتور
            </label>
        </div>`;
}

function psychReadForm(f) {
    return {
        name: f.name.value.trim(),
        role: f.role.value.trim(),
        photo: f.photo.value.trim(),
        whatsapp: f.whatsapp.value.trim().replace(/[^0-9]/g, ''),
        order: Number(f.order.value) || 0,
        placement: f.placement.value,
        active: f.placement.value !== 'hidden',
        perRowDesktop: psychClamp(f.perRowDesktop.value, 1, 6, 4),
        perRowMobile: psychClamp(f.perRowMobile.value, 1, 3, 2),
        shape: f.shape.value === 'square' ? 'square' : 'circle',
        glow: !!f.glow.checked,
    };
}

function psychPlacementBadge(d) {
    const pl = psychPlacementOf(d);
    const map = { both: ['الرئيسية + الصفحة', '#2e9e5b'], home: ['الرئيسية فقط', '#1e6bff'], page: ['صفحة الأخصائيين فقط', '#b8860b'], hidden: ['مخفي', '#e05656'] };
    const [t, c] = map[pl];
    return `<span style="color:${c};font-size:0.8rem;">(${t})</span>`;
}

function psychRenderAdmin() {
    const wrap = document.getElementById('psychDoctorsAdminWrap');
    if (!wrap || !psychDoctorsAdminData) return;

    const itemsHtml = psychDoctorsAdminData.list.map(d => `
        <details style="background:var(--admin-panel-2);border:1px solid var(--admin-border);border-radius:10px;margin-bottom:10px;">
            <summary style="padding:12px 16px;cursor:pointer;color:var(--admin-text);display:flex;justify-content:space-between;align-items:center;">
                <span>${d.name || '(بدون اسم)'} ${psychPlacementBadge(d)}</span>
                <button type="button" title="حذف" class="btn-outline" style="padding:4px 8px;color:#e05656;" onclick="event.preventDefault();psychDeleteDoctor('${d.id}')"><i class="fas fa-trash"></i></button>
            </summary>
            <form onsubmit="psychSaveDoctor(event, '${d.id}')" style="padding:0 16px 16px;display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                <div class="form-group"><label>اسم الطبيب</label><input type="text" name="name" value="${(d.name || '').replace(/"/g, '&quot;')}" required></div>
                <div class="form-group"><label>التخصص (اختياري)</label><input type="text" name="role" value="${(d.role || '').replace(/"/g, '&quot;')}" placeholder="مثال: استشاري نفسي"></div>
                <div class="form-group" style="grid-column:1/-1;"><label>رابط صورة الطبيب</label><input type="text" name="photo" value="${(d.photo || '').replace(/"/g, '&quot;')}" placeholder="https://..."></div>
                <div class="form-group"><label>رقم واتساب (بصيغة دولية بدون + مثال: 201116677208)</label><input type="text" name="whatsapp" value="${(d.whatsapp || '').replace(/"/g, '&quot;')}" required placeholder="201116677208"></div>
                <div class="form-group"><label>ترتيب العرض</label><input type="number" name="order" value="${d.order || 0}"></div>
                ${psychLayoutFields(d)}
                <div class="form-group" style="grid-column:1/-1;"><button type="submit" class="form-submit">حفظ بيانات الطبيب</button></div>
            </form>
        </details>`).join('');

    wrap.innerHTML = `
        <div style="background:var(--admin-panel-2);border:1px solid var(--admin-border);border-radius:12px;padding:20px;margin-bottom:20px;">
            <h3 style="color:var(--admin-text);margin-bottom:14px;font-size:1rem;">إضافة طبيب جديد</h3>
            <form onsubmit="psychAddDoctor(event)" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                <div class="form-group"><label>اسم الطبيب</label><input type="text" name="name" required></div>
                <div class="form-group"><label>التخصص (اختياري)</label><input type="text" name="role" placeholder="مثال: استشاري نفسي"></div>
                <div class="form-group" style="grid-column:1/-1;"><label>رابط صورة الطبيب</label><input type="text" name="photo" placeholder="https://..."></div>
                <div class="form-group"><label>رقم واتساب (بصيغة دولية بدون + مثال: 201116677208)</label><input type="text" name="whatsapp" required placeholder="201116677208"></div>
                <div class="form-group"><label>ترتيب العرض</label><input type="number" name="order" value="${psychDoctorsAdminData.list.length + 1}"></div>
                ${psychLayoutFields({})}
                <div class="form-group" style="grid-column:1/-1;"><button type="submit" class="form-submit" style="width:auto;padding:10px 24px;">إضافة الطبيب</button></div>
            </form>
        </div>

        <h3 style="color:var(--admin-text);margin-bottom:14px;font-size:1rem;">الأطباء الحاليون (${psychDoctorsAdminData.list.length})</h3>
        ${itemsHtml || '<p style="color:var(--admin-text-muted);">لا يوجد أطباء بعد.</p>'}`;
}

async function psychAddDoctor(event) {
    event.preventDefault();
    const f = event.target;
    const data = psychReadForm(f);
    await db.collection('psychDoctors').add(data);
    showToast('تم إضافة الطبيب');
    renderAdminPsychDoctors();
}

async function psychSaveDoctor(event, docId) {
    event.preventDefault();
    const f = event.target;
    const patch = psychReadForm(f);
    await db.collection('psychDoctors').doc(docId).set(patch, { merge: true });
    showToast('تم حفظ بيانات الطبيب');
    renderAdminPsychDoctors();
}

async function psychDeleteDoctor(docId) {
    if (!confirm('حذف هذا الطبيب؟')) return;
    await db.collection('psychDoctors').doc(docId).delete();
    showToast('تم الحذف');
    renderAdminPsychDoctors();
}
