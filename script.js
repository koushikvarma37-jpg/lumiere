/* ═══════════════════════════════════════════════
   LUMIERE — Core Application Logic
   Fashion Model × Investor Marketplace
   Full API Integration
   ═══════════════════════════════════════════════ */

(function () {
    'use strict';

    const API = '';  // same origin

    /* ──────────────────────────────────
       STATE
       ────────────────────────────────── */
    let currentRole = 'client';
    let currentUser = null;
    let authToken = localStorage.getItem('lumiere_token') || null;
    let isRegisterMode = false;
    let cachedProfiles = [];
    let openDropdown = null;

    let activeFilters = {
        gender: 'all',
        category: 'all',
        location: 'all',
        minHeight: 150,
        search: ''
    };

    /* ──────────────────────────────────
       DOM REFERENCES
       ────────────────────────────────── */
    const mainNav = document.getElementById('mainNav');
    const modelGrid = document.getElementById('modelGrid');
    const searchInput = document.getElementById('searchInput');
    const heightSlider = document.getElementById('heightSlider');
    const heightValue = document.getElementById('heightValue');
    const resultsCount = document.getElementById('resultsCount');
    const modalBackdrop = document.getElementById('modalBackdrop');
    const authBackdrop = document.getElementById('authBackdrop');
    const authTrigger = document.getElementById('authTrigger');
    const toast = document.getElementById('toast');
    const notificationsPanel = document.getElementById('notificationsPanel');
    /* ══════════════════════════════════════════
       1. HEAVY WATER ORB (HIGH FPS PHYSICS)
       ══════════════════════════════════════════ */
    const waterOrb = document.getElementById('waterOrb');
    let orbX = window.innerWidth / 2;
    let orbY = window.innerHeight / 2;
    let mouseX = orbX;
    let mouseY = orbY;
    let orbVisible = false;
    let velocityX = 0;
    let velocityY = 0;

    const tension = 0.04;
    const damping = 0.85;

    function updateOrb() {
        const ax = (mouseX - orbX) * tension;
        const ay = (mouseY - orbY) * tension;
        
        velocityX += ax;
        velocityY += ay;
        
        velocityX *= damping;
        velocityY *= damping;
        
        orbX += velocityX;
        orbY += velocityY;
        
        if (waterOrb) {
            waterOrb.style.left = orbX + 'px';
            waterOrb.style.top = orbY + 'px';
        }
        
        requestAnimationFrame(updateOrb);
    }

    document.addEventListener('mousemove', function (e) {
        mouseX = e.clientX;
        mouseY = e.clientY;
        if (!orbVisible && waterOrb) {
            orbVisible = true;
            waterOrb.classList.add('visible');
        }
    });

    document.addEventListener('mouseleave', function () {
        orbVisible = false;
        if (waterOrb) waterOrb.classList.remove('visible');
    });

    requestAnimationFrame(updateOrb);


    /* ══════════════════════════════════════════
       2. SCROLL & INTERACTIVE EFFECTS
       ══════════════════════════════════════════ */
    window.addEventListener('scroll', function () {
        mainNav.classList.toggle('scrolled', window.scrollY > 60);
    });

    // Intersection Observer for scroll reveal animations
    const revealElements = document.querySelectorAll('.reveal-up, .reveal-blur, .search-section, .about, .model-card, .portal');
    revealElements.forEach(el => {
        if (!el.classList.contains('reveal-up') && !el.classList.contains('reveal-blur')) {
            el.classList.add('reveal-up'); // Add default reveal class if not present
        }
    });

    const revealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('revealed');
                observer.unobserve(entry.target);
            }
        });
    }, {
        root: null,
        threshold: 0.15,
        rootMargin: "0px 0px -50px 0px"
    });

    document.querySelectorAll('.reveal-up, .reveal-blur').forEach(el => revealObserver.observe(el));

    // Magnetic Buttons Effect
    const magneticButtons = document.querySelectorAll('.btn-primary, .btn-secondary');
    magneticButtons.forEach(btn => {
        btn.addEventListener('mousemove', function(e) {
            const rect = btn.getBoundingClientRect();
            const x = e.clientX - rect.left - rect.width / 2;
            const y = e.clientY - rect.top - rect.height / 2;
            
            // Move button slightly towards cursor
            btn.style.transform = `translate(${x * 0.3}px, ${y * 0.3}px)`;
        });

        btn.addEventListener('mouseleave', function() {
            btn.style.transform = 'translate(0px, 0px)';
        });
    });

    // Global Click Ripple Effect
    document.addEventListener('mousedown', function(e) {
        // Only trigger on buttons or links
        let target = e.target.closest('button, a, .model-card');
        if (target) {
            const ripple = document.createElement('div');
            ripple.className = 'click-ripple';
            ripple.style.left = e.clientX + 'px';
            ripple.style.top = e.clientY + 'px';
            
            // Size based on element
            const rect = target.getBoundingClientRect();
            const size = Math.max(rect.width, rect.height) * 2;
            ripple.style.width = ripple.style.height = size + 'px';
            
            document.body.appendChild(ripple);
            
            setTimeout(() => {
                ripple.remove();
            }, 600);
        }
    });

    /* ══════════════════════════════════════════
       3. ROLE TOGGLE
       ══════════════════════════════════════════ */
    var roleButtons = document.querySelectorAll('.nav__role-btn');
    roleButtons.forEach(function (btn) {
        btn.addEventListener('click', function () {
            roleButtons.forEach(function (b) { b.classList.remove('active'); });
            btn.classList.add('active');
            currentRole = btn.dataset.role;
            showToast('Viewing as ' + capitalize(currentRole));
        });
    });

    /* ══════════════════════════════════════════
       4. API HELPERS
       ══════════════════════════════════════════ */
    function apiHeaders() {
        var h = { 'Content-Type': 'application/json' };
        if (authToken) h['Authorization'] = 'Bearer ' + authToken;
        return h;
    }

    async function apiFetch(url, options) {
        options = options || {};
        options.headers = Object.assign(apiHeaders(), options.headers || {});
        try {
            var res = await fetch(API + url, options);
            var data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Request failed');
            return data;
        } catch (err) {
            throw err;
        }
    }

    /* ══════════════════════════════════════════
       5. AUTH SYSTEM
       ══════════════════════════════════════════ */
    function openAuth() {
        authBackdrop.classList.add('open');
        document.body.style.overflow = 'hidden';
        if (waterOrb) waterOrb.style.display = 'none';
    }

    function closeAuth() {
        authBackdrop.classList.remove('open');
        document.body.style.overflow = '';
        document.getElementById('authError').textContent = '';
        if (waterOrb) waterOrb.style.display = 'block';
    }

    authTrigger.addEventListener('click', function () {
        if (currentUser) {
            // Toggle notifications panel
            var panel = notificationsPanel;
            if (panel.style.display === 'none') {
                loadConnections();
                panel.style.display = 'block';
            } else {
                panel.style.display = 'none';
            }
        } else {
            openAuth();
        }
    });

    document.getElementById('authClose').addEventListener('click', closeAuth);
    authBackdrop.addEventListener('click', function (e) {
        if (e.target === authBackdrop) closeAuth();
    });

    // Toggle login / register
    document.getElementById('authToggleBtn').addEventListener('click', function () {
        isRegisterMode = !isRegisterMode;
        document.getElementById('authTitle').textContent = isRegisterMode ? 'Create Account' : 'Sign In';
        document.getElementById('authSubtitle').textContent = isRegisterMode
            ? 'Join the Lumière community'
            : 'Access your Lumière account';
        document.getElementById('nameFieldWrap').style.display = isRegisterMode ? 'block' : 'none';
        document.getElementById('roleFieldWrap').style.display = isRegisterMode ? 'block' : 'none';
        document.getElementById('authSubmitBtn').textContent = isRegisterMode ? 'Create Account' : 'Sign In';
        document.getElementById('authToggleText').textContent = isRegisterMode
            ? 'Already have an account?'
            : "Don't have an account?";
        document.getElementById('authToggleBtn').textContent = isRegisterMode ? 'Sign in' : 'Create one';
        document.getElementById('authError').textContent = '';
    });

    // Auth form submit
    document.getElementById('authForm').addEventListener('submit', async function (e) {
        e.preventDefault();
        var errorEl = document.getElementById('authError');
        errorEl.textContent = '';

        var email = document.getElementById('authEmail').value.trim();
        var password = document.getElementById('authPassword').value;

        if (!email || !password) {
            errorEl.textContent = 'Please fill in all fields';
            return;
        }

        try {
            var data;
            if (isRegisterMode) {
                var name = document.getElementById('authName').value.trim();
                var role = document.querySelector('input[name="authRole"]:checked').value;
                if (!name) {
                    errorEl.textContent = 'Please enter your name';
                    return;
                }
                data = await apiFetch('/api/auth/register', {
                    method: 'POST',
                    body: JSON.stringify({ email: email, password: password, name: name, role: role })
                });
            } else {
                data = await apiFetch('/api/auth/login', {
                    method: 'POST',
                    body: JSON.stringify({ email: email, password: password })
                });
            }

            authToken = data.token;
            currentUser = data.user;
            localStorage.setItem('lumiere_token', authToken);
            updateAuthUI();
            closeAuth();
            showToast('Welcome, ' + currentUser.name);

            // Switch role toggle to user's role
            if (currentUser.role) {
                currentRole = currentUser.role;
                roleButtons.forEach(function (b) {
                    b.classList.toggle('active', b.dataset.role === currentRole);
                });
            }
        } catch (err) {
            errorEl.textContent = err.message || 'Authentication failed';
        }
    });

    function updateAuthUI() {
        if (currentUser) {
            authTrigger.textContent = currentUser.name.split(' ')[0];
            authTrigger.className = 'nav__link nav__auth-btn nav__user-name';
        } else {
            authTrigger.textContent = 'Sign In';
            authTrigger.className = 'nav__link nav__auth-btn';
        }
    }

    // Check existing token
    async function checkAuth() {
        if (!authToken) return;
        try {
            var data = await apiFetch('/api/auth/me');
            currentUser = data.user;
            currentRole = currentUser.role;
            roleButtons.forEach(function (b) {
                b.classList.toggle('active', b.dataset.role === currentRole);
            });
            updateAuthUI();
        } catch (err) {
            authToken = null;
            localStorage.removeItem('lumiere_token');
        }
    }

    // Logout (double click on name)
    authTrigger.addEventListener('dblclick', function () {
        if (currentUser) {
            currentUser = null;
            authToken = null;
            localStorage.removeItem('lumiere_token');
            updateAuthUI();
            notificationsPanel.style.display = 'none';
            showToast('Signed out');
        }
    });

    /* ══════════════════════════════════════════
       6. SEARCH & FILTERS
       ══════════════════════════════════════════ */
    var searchTimeout;
    searchInput.addEventListener('input', function () {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(function () {
            activeFilters.search = searchInput.value.trim();
            fetchProfiles();
        }, 300);
    });

    document.getElementById('searchBtn').addEventListener('click', function () {
        activeFilters.search = searchInput.value.trim();
        fetchProfiles();
    });

    heightSlider.addEventListener('input', function () {
        var val = parseInt(this.value);
        activeFilters.minHeight = val;
        heightValue.textContent = val > 150 ? cmToFeetInches(val) : 'Any';
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(function () { fetchProfiles(); }, 200);
    });

    // Filter dropdowns
    document.querySelectorAll('.filter-btn[data-filter]').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
            e.stopPropagation();
            var filterType = btn.dataset.filter;
            var dropdown = document.getElementById(filterType + 'Dropdown');
            if (openDropdown && openDropdown !== dropdown) closeAllDropdowns();
            var isOpen = dropdown.classList.contains('open');
            closeAllDropdowns();
            if (!isOpen) {
                dropdown.classList.add('open');
                btn.classList.add('open');
                openDropdown = dropdown;
            }
        });
    });

    document.querySelectorAll('.filter-dropdown__item').forEach(function (item) {
        item.addEventListener('click', function () {
            var dropdown = item.closest('.filter-dropdown');
            var filterType = dropdown.id.replace('Dropdown', '');
            var value = item.dataset.value;
            dropdown.querySelectorAll('.filter-dropdown__item').forEach(function (i) {
                i.classList.remove('selected');
            });
            item.classList.add('selected');
            activeFilters[filterType] = value;
            var btn = document.getElementById(filterType + 'Btn');
            btn.textContent = value === 'all' ? capitalize(filterType) + ' ' : value + ' ';
            btn.classList.toggle('active', value !== 'all');
            var arrow = document.createElement('span');
            arrow.className = 'arrow';
            arrow.textContent = '▾';
            btn.appendChild(arrow);
            closeAllDropdowns();
            fetchProfiles();
        });
    });

    document.addEventListener('click', closeAllDropdowns);

    function closeAllDropdowns() {
        document.querySelectorAll('.filter-dropdown').forEach(function (d) { d.classList.remove('open'); });
        document.querySelectorAll('.filter-btn').forEach(function (b) { b.classList.remove('open'); });
        openDropdown = null;
    }

    /* ══════════════════════════════════════════
       7. FETCH PROFILES FROM API
       ══════════════════════════════════════════ */
    async function fetchProfiles() {
        try {
            var params = new URLSearchParams();
            if (activeFilters.gender !== 'all') params.set('gender', activeFilters.gender);
            if (activeFilters.category !== 'all') params.set('category', activeFilters.category);
            if (activeFilters.location !== 'all') params.set('location', activeFilters.location);
            if (activeFilters.minHeight > 150) params.set('minHeight', activeFilters.minHeight);
            if (activeFilters.search) params.set('q', activeFilters.search);

            var url = '/api/profiles' + (params.toString() ? '?' + params.toString() : '');
            var data = await apiFetch(url);
            cachedProfiles = data.profiles || [];
            renderGrid(cachedProfiles);

            // Update hero stats
            document.getElementById('statTalent').textContent = data.pagination ? data.pagination.total : cachedProfiles.length;
        } catch (err) {
            console.error('Failed to fetch profiles:', err);
            // Fallback: show any cached profiles
            if (cachedProfiles.length > 0) {
                renderGrid(cachedProfiles);
            }
        }
    }

    /* ══════════════════════════════════════════
       8. RENDER GRID
       ══════════════════════════════════════════ */
    function renderGrid(profiles) {
        modelGrid.innerHTML = '';
        resultsCount.innerHTML = 'Showing <span>' + profiles.length + '</span> ' +
            (profiles.length === 1 ? 'face' : 'faces');

        if (profiles.length === 0) {
            modelGrid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:80px 0;">' +
                '<p style="font-family:var(--ff-serif);font-size:1.6rem;color:var(--clr-charcoal);margin-bottom:8px;">No faces found</p>' +
                '<p style="font-size:0.85rem;color:var(--clr-charcoal);font-weight:300;">Try adjusting your filters or search terms.</p>' +
                '</div>';
            return;
        }

        profiles.forEach(function (profile, index) {
            var card = document.createElement('div');
            card.className = 'model-card';
            card.style.transitionDelay = (index * 0.08) + 's';

            var imgSrc = profile.avatar_url || 'images/hero_model.png';
            card.innerHTML =
                '<div class="model-card__image-container">' +
                '<img class="model-card__image" src="' + imgSrc + '" alt="' + profile.name + '">' +
                '<div class="model-card__overlay">' +
                '<span class="model-card__overlay-text">View Portfolio →</span>' +
                '</div>' +
                '</div>' +
                '<div class="model-card__info">' +
                '<h3 class="model-card__name">' + profile.name + '</h3>' +
                '<p class="model-card__category">' + profile.category + '</p>' +
                '<div class="model-card__quick-stats">' +
                '<span class="model-card__stat"><strong>' + cmToFeetInches(profile.height) + '</strong></span>' +
                '<span class="model-card__stat">' + profile.location + '</span>' +
                '</div>' +
                '</div>';

            card.addEventListener('click', function () {
                openCompCard(profile);
            });

            modelGrid.appendChild(card);

            requestAnimationFrame(function () {
                setTimeout(function () {
                    card.classList.add('visible');
                }, 50 + index * 80);
            });
        });
    }

    /* ══════════════════════════════════════════
       9. COMP CARD MODAL
       ══════════════════════════════════════════ */
    function openCompCard(profile) {
        var imgSrc = profile.avatar_url || 'images/hero_model.png';
        document.getElementById('modalImage').src = imgSrc;
        document.getElementById('modalImage').alt = profile.name + ' portfolio';
        document.getElementById('modalCategory').textContent = profile.category;
        document.getElementById('modalName').textContent = profile.name;
        document.getElementById('modalLocation').textContent = profile.location + ' • ' +
            (profile.agency_status === 'signed' ? profile.agency : 'Freelance');
        document.getElementById('modalBio').textContent = profile.bio;

        // Measurements
        var measHTML =
            meas(cmToFeetInches(profile.height), 'Height') +
            meas(profile.bust + '"', 'Bust') +
            meas(profile.waist + '"', 'Waist') +
            meas(profile.hips + '"', 'Hips') +
            meas('EU ' + profile.shoe, 'Shoe') +
            meas(profile.gender === 'female' ? 'F' : 'M', 'Gender');
        document.getElementById('modalMeasurements').innerHTML = measHTML;

        // Agency
        var agencyContainer = document.getElementById('modalAgency');
        var dot = agencyContainer.querySelector('.modal__agency-dot');
        var text = agencyContainer.querySelector('.modal__agency-text');
        if (profile.agency_status === 'signed') {
            dot.className = 'modal__agency-dot';
            text.innerHTML = 'Represented by <strong>' + profile.agency + '</strong>';
        } else {
            dot.className = 'modal__agency-dot freelance';
            text.innerHTML = '<strong>Freelance</strong> — Open to representation';
        }

        // Role-based actions
        var actionsContainer = document.getElementById('modalActions');
        var userId = profile.user_id;

        if (currentRole === 'client') {
            actionsContainer.innerHTML =
                '<button class="btn-primary" id="actionPrimary">Request Booking</button>' +
                '<button class="btn-secondary" id="actionSecondary">Message Talent</button>';
            document.getElementById('actionPrimary').onclick = function () { sendConnection(userId, 'booking', profile.name); };
            document.getElementById('actionSecondary').onclick = function () { sendConnection(userId, 'message', profile.name); };
        } else if (currentRole === 'investor') {
            actionsContainer.innerHTML =
                '<button class="btn-primary" id="actionPrimary">Offer Backing</button>' +
                '<button class="btn-secondary" id="actionSecondary">Propose Representation</button>';
            document.getElementById('actionPrimary').onclick = function () { sendConnection(userId, 'backing', profile.name); };
            document.getElementById('actionSecondary').onclick = function () { sendConnection(userId, 'representation', profile.name); };
        } else {
            actionsContainer.innerHTML =
                '<button class="btn-primary" disabled>Edit Portfolio (Coming Soon)</button>' +
                '<button class="btn-secondary" disabled>Manage Visibility</button>';
        }

        modalBackdrop.classList.add('open');
        document.body.style.overflow = 'hidden';
    }

    function closeCompCard() {
        modalBackdrop.classList.remove('open');
        document.body.style.overflow = '';
    }

    document.getElementById('modalClose').addEventListener('click', closeCompCard);
    modalBackdrop.addEventListener('click', function (e) {
        if (e.target === modalBackdrop) closeCompCard();
    });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            closeCompCard();
            closeAuth();
        }
    });

    function meas(value, label) {
        return '<div class="modal__measure-item">' +
            '<div class="modal__measure-value">' + value + '</div>' +
            '<div class="modal__measure-label">' + label + '</div>' +
            '</div>';
    }

    /* ══════════════════════════════════════════
       10. CONNECTIONS API
       ══════════════════════════════════════════ */
    async function sendConnection(toUserId, type, name) {
        if (!currentUser) {
            showToast('Please sign in first');
            openAuth();
            return;
        }

        try {
            await apiFetch('/api/connections', {
                method: 'POST',
                body: JSON.stringify({
                    to_user_id: toUserId,
                    type: type,
                    message: capitalize(type) + ' request from ' + currentUser.name
                })
            });
            showToast(capitalize(type) + ' request sent to ' + name);
        } catch (err) {
            showToast(err.message || 'Failed to send request');
        }
    }

    async function loadConnections() {
        if (!currentUser) return;

        try {
            var data = await apiFetch('/api/connections');
            var list = document.getElementById('notifList');
            list.innerHTML = '';

            var all = [];
            // Incoming
            (data.incoming || []).forEach(function (c) {
                c._direction = 'incoming';
                c._name = c.from_name;
                all.push(c);
            });
            // Outgoing
            (data.outgoing || []).forEach(function (c) {
                c._direction = 'outgoing';
                c._name = c.to_name;
                all.push(c);
            });

            // Sort by date
            all.sort(function (a, b) { return b.id - a.id; });

            if (all.length === 0) {
                list.innerHTML = '<div class="notif-empty">No connections yet</div>';
                return;
            }

            all.forEach(function (c) {
                var item = document.createElement('div');
                item.className = 'notif-item';

                var dirText = c._direction === 'incoming' ? 'From' : 'To';
                var typeLabel = capitalize(c.type);
                var statusClass = c.status;

                var html =
                    '<span class="notif-item__type">' + typeLabel + ' • ' + dirText + '</span>' +
                    '<span class="notif-item__text">' + c._name + '</span>' +
                    '<span class="notif-item__status ' + statusClass + '">' + c.status + '</span>';

                // Show accept/decline for incoming pending
                if (c._direction === 'incoming' && c.status === 'pending') {
                    html += '<div class="notif-item__actions">' +
                        '<button class="notif-accept" data-id="' + c.id + '" data-action="accepted">Accept</button>' +
                        '<button class="notif-decline" data-id="' + c.id + '" data-action="declined">Decline</button>' +
                        '</div>';
                }

                item.innerHTML = html;
                list.appendChild(item);
            });

            // Bind accept/decline clicks
            list.querySelectorAll('[data-action]').forEach(function (btn) {
                btn.addEventListener('click', async function () {
                    var connId = btn.dataset.id;
                    var action = btn.dataset.action;
                    try {
                        await apiFetch('/api/connections/' + connId, {
                            method: 'PUT',
                            body: JSON.stringify({ status: action })
                        });
                        showToast('Connection ' + action);
                        loadConnections();
                    } catch (err) {
                        showToast(err.message);
                    }
                });
            });
        } catch (err) {
            console.error('Failed to load connections:', err);
        }
    }

    // Close notifications panel
    document.getElementById('notifClose').addEventListener('click', function () {
        notificationsPanel.style.display = 'none';
    });

    /* ══════════════════════════════════════════
       11. TOAST
       ══════════════════════════════════════════ */
    window.showToast = function (message) {
        toast.textContent = message;
        toast.classList.add('show');
        setTimeout(function () {
            toast.classList.remove('show');
        }, 2800);
    };

    function showToast(msg) { window.showToast(msg); }

    /* ══════════════════════════════════════════
       12. UTILITIES
       ══════════════════════════════════════════ */
    function cmToFeetInches(cm) {
        var totalInches = cm / 2.54;
        var feet = Math.floor(totalInches / 12);
        var inches = Math.round(totalInches % 12);
        if (inches === 12) { feet++; inches = 0; }
        return feet + "'" + inches + '"';
    }

    function capitalize(str) {
        return str.charAt(0).toUpperCase() + str.slice(1);
    }

    /* ══════════════════════════════════════════
       13. TALENT PORTAL — OPPORTUNITIES
       ══════════════════════════════════════════ */
    var cachedOpportunities = [];
    var portalFilter = 'all';
    var selectedOpp = null;
    var oppModalBackdrop = document.getElementById('oppModalBackdrop');
    var opportunityGrid = document.getElementById('opportunityGrid');
    var applicationsPanel = document.getElementById('applicationsPanel');
    var portalFiltersContainer = document.getElementById('portalFilters');

    // Portal tabs
    document.querySelectorAll('.portal__tab').forEach(function (tab) {
        tab.addEventListener('click', function () {
            document.querySelectorAll('.portal__tab').forEach(function (t) { t.classList.remove('active'); });
            tab.classList.add('active');
            var tabName = tab.dataset.tab;
            if (tabName === 'board') {
                opportunityGrid.style.display = 'grid';
                applicationsPanel.style.display = 'none';
                portalFiltersContainer.style.display = 'flex';
            } else {
                opportunityGrid.style.display = 'none';
                applicationsPanel.style.display = 'block';
                portalFiltersContainer.style.display = 'none';
                loadMyApplications();
            }
        });
    });

    // Portal type filters
    document.querySelectorAll('.portal__filter-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
            document.querySelectorAll('.portal__filter-btn').forEach(function (b) { b.classList.remove('active'); });
            btn.classList.add('active');
            portalFilter = btn.dataset.type;
            fetchOpportunities();
        });
    });

    // Fetch opportunities
    async function fetchOpportunities() {
        try {
            var params = new URLSearchParams();
            if (portalFilter !== 'all') params.set('type', portalFilter);
            var url = '/api/opportunities' + (params.toString() ? '?' + params.toString() : '');
            var data = await apiFetch(url);
            cachedOpportunities = data.opportunities || [];
            renderOpportunities(cachedOpportunities);
        } catch (err) {
            console.error('Failed to fetch opportunities:', err);
        }
    }

    // Render opportunity cards
    function renderOpportunities(opportunities) {
        opportunityGrid.innerHTML = '';

        if (opportunities.length === 0) {
            opportunityGrid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:60px 0;">' +
                '<p style="font-family:var(--ff-serif);font-size:1.4rem;color:var(--clr-charcoal);margin-bottom:8px;">No opportunities in this category</p>' +
                '<p style="font-size:0.82rem;color:var(--clr-charcoal);font-weight:300;">Check back soon for new postings.</p></div>';
            return;
        }

        opportunities.forEach(function (opp, index) {
            var card = document.createElement('div');
            card.className = 'opp-card';

            var deadlineDate = opp.deadline ? new Date(opp.deadline) : null;
            var daysLeft = deadlineDate ? Math.ceil((deadlineDate - new Date()) / (1000 * 60 * 60 * 24)) : null;
            var deadlineText = daysLeft !== null ? (daysLeft > 0 ? daysLeft + 'd left' : 'Expired') : '';
            var deadlineClass = daysLeft !== null && daysLeft <= 7 ? 'urgent' : '';

            card.innerHTML =
                '<div class="opp-card__top">' +
                '<span class="opp-card__type-badge ' + opp.type + '">' + opp.type + '</span>' +
                '<span class="opp-card__applicants">' + (opp.application_count || 0) + ' applicants</span>' +
                '</div>' +
                '<h3 class="opp-card__title">' + opp.title + '</h3>' +
                '<p class="opp-card__brand">by ' + opp.brand_name + ' • ' + (opp.poster_role === 'investor' ? 'Investor' : 'Brand') + '</p>' +
                '<p class="opp-card__desc">' + opp.description + '</p>' +
                '<div class="opp-card__footer">' +
                '<span class="opp-card__meta">📍 <strong>' + (opp.location || 'TBD') + '</strong></span>' +
                '<span class="opp-card__meta">💰 <strong>' + (opp.compensation || 'Negotiable') + '</strong></span>' +
                (deadlineText ? '<span class="opp-card__deadline ' + deadlineClass + '">⏰ ' + deadlineText + '</span>' : '') +
                '</div>';

            card.addEventListener('click', function () {
                openOppModal(opp);
            });

            opportunityGrid.appendChild(card);

            requestAnimationFrame(function () {
                setTimeout(function () {
                    card.classList.add('visible');
                }, 50 + index * 60);
            });
        });
    }

    // Open opportunity detail modal
    function openOppModal(opp) {
        selectedOpp = opp;
        document.getElementById('oppType').textContent = opp.type;
        document.getElementById('oppType').className = 'opp-modal__type-badge ' + opp.type;
        document.getElementById('oppTitle').textContent = opp.title;
        document.getElementById('oppBrand').textContent = 'Posted by ' + opp.brand_name + ' (' + (opp.poster_role === 'investor' ? 'Investor' : 'Brand/Client') + ')';
        document.getElementById('oppLocation').textContent = opp.location || 'TBD';
        document.getElementById('oppComp').textContent = opp.compensation || 'Negotiable';
        document.getElementById('oppApplicants').textContent = (opp.application_count || 0) + ' applications';

        var deadlineDate = opp.deadline ? new Date(opp.deadline) : null;
        document.getElementById('oppDeadline').textContent = deadlineDate ? deadlineDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : 'Open-ended';

        document.getElementById('oppDescription').textContent = opp.description;
        document.getElementById('oppRequirements').textContent = opp.requirements || 'No specific requirements listed';
        document.getElementById('oppCoverNote').value = '';

        // Show/hide cover note and apply button based on user role
        var coverSection = document.getElementById('oppCoverSection');
        var applyBtn = document.getElementById('oppApplyBtn');

        if (currentUser && currentUser.role === 'talent') {
            coverSection.style.display = 'block';
            applyBtn.textContent = 'Apply Now';
            applyBtn.disabled = false;
            applyBtn.style.opacity = '1';
        } else if (currentUser) {
            coverSection.style.display = 'none';
            applyBtn.textContent = 'Only Talent Can Apply';
            applyBtn.disabled = true;
            applyBtn.style.opacity = '0.5';
        } else {
            coverSection.style.display = 'none';
            applyBtn.textContent = 'Sign In to Apply';
            applyBtn.disabled = false;
            applyBtn.style.opacity = '1';
        }

        oppModalBackdrop.classList.add('open');
        document.body.style.overflow = 'hidden';
    }

    function closeOppModal() {
        oppModalBackdrop.classList.remove('open');
        document.body.style.overflow = '';
        selectedOpp = null;
    }

    document.getElementById('oppModalClose').addEventListener('click', closeOppModal);
    document.getElementById('oppCloseBtn').addEventListener('click', closeOppModal);
    oppModalBackdrop.addEventListener('click', function (e) {
        if (e.target === oppModalBackdrop) closeOppModal();
    });

    // Apply button
    document.getElementById('oppApplyBtn').addEventListener('click', async function () {
        if (!currentUser) {
            closeOppModal();
            openAuth();
            showToast('Please sign in as talent to apply');
            return;
        }

        if (!selectedOpp) return;

        try {
            var coverNote = document.getElementById('oppCoverNote').value.trim();
            await apiFetch('/api/opportunities/' + selectedOpp.id + '/apply', {
                method: 'POST',
                body: JSON.stringify({ cover_note: coverNote })
            });
            showToast('Application sent to ' + selectedOpp.brand_name + '!');
            closeOppModal();
            fetchOpportunities(); // refresh counts
        } catch (err) {
            showToast(err.message || 'Failed to apply');
        }
    });

    // Load My Applications
    async function loadMyApplications() {
        if (!currentUser || currentUser.role !== 'talent') {
            document.getElementById('applicationsList').innerHTML =
                '<div class="app-empty"><strong>Sign in as Talent</strong>Sign in with a talent account to view your applications.</div>';
            return;
        }

        try {
            var data = await apiFetch('/api/opportunities/my/applications');
            var list = document.getElementById('applicationsList');
            var apps = data.applications || [];

            if (apps.length === 0) {
                list.innerHTML = '<div class="app-empty"><strong>No applications yet</strong>Browse the opportunity board and apply to campaigns, castings, and investment offers.</div>';
                return;
            }

            list.innerHTML = '';
            apps.forEach(function (app) {
                var card = document.createElement('div');
                card.className = 'app-card';
                card.innerHTML =
                    '<div class="app-card__info">' +
                    '<h4 class="app-card__title">' + app.opportunity_title + '</h4>' +
                    '<p class="app-card__brand">' + app.brand_name + ' • ' + capitalize(app.opportunity_type) + '</p>' +
                    '<p class="app-card__meta">' + app.opportunity_location + ' • ' + app.compensation + '</p>' +
                    '</div>' +
                    '<span class="app-card__status ' + app.status + '">' + app.status + '</span>';
                list.appendChild(card);
            });
        } catch (err) {
            console.error('Failed to load applications:', err);
            document.getElementById('applicationsList').innerHTML =
                '<div class="app-empty"><strong>Error loading applications</strong>Please try again later.</div>';
        }
    }

    /* ══════════════════════════════════════════
       14. SECTION ANIMATIONS
       ══════════════════════════════════════════ */
    function animateSections() {
        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.style.opacity = '1';
                    entry.target.style.transform = 'translateY(0)';
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.1 });

        document.querySelectorAll('.search-section, .portal, .about, .footer').forEach(function (section) {
            section.style.opacity = '0';
            section.style.transform = 'translateY(30px)';
            section.style.transition = 'opacity 0.7s ease, transform 0.7s ease';
            observer.observe(section);
        });
    }

    /* ══════════════════════════════════════════
       INIT
       ══════════════════════════════════════════ */
    async function init() {
        // Set placeholder stats
        document.getElementById('statBrands').textContent = '890';
        document.getElementById('statInvestors').textContent = '120';

        // Check saved auth
        await checkAuth();

        // Load profiles from API
        await fetchProfiles();

        // Load opportunities
        await fetchOpportunities();

        // Animate sections
        animateSections();
    }

    // Close opp modal on Escape too
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') closeOppModal();
    });

    init();

})();

