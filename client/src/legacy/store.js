// ==========================================
        // 1. DATABASE CATALOG
        // ==========================================
        var PRODUCTS = [];
var quickViewImages = [];
var quickViewImageIndex = 0;
        var authenticatedCustomer = false;

        function normalizeProduct(p) {
            return {
                id: p._id,
                legacyId: p.legacyId,
                name: p.name,
                petTag: p.petType || "Both",
                category: p.category || "",
                badge: p.badge || (p.bestSeller ? "Best Seller" : "Pets Palace Pick"),
                bestSeller: !!p.bestSeller,
                rating: p.rating || 0,
                reviews: p.reviews || 0,
                pricePKR: p.price,
                priceUSD: p.priceUSD || 0,
                image: p.image || p.images?.[0] || "https://placehold.co/600x600/FFFCE6/1E2B4D?text=Pets+Palace",
                images: [...new Set([p.image, ...(p.images || [])].filter(Boolean))],
                fallbackText: encodeURIComponent(p.name),
                description: p.description || "",
                highlights: p.highlights?.length ? p.highlights : ["Quality-tested for happy pets"],
                stock: p.stock ?? 0,
            };
        }

        function escapeHtml(value) {
            return String(value ?? "").replace(/[&<>"']/g, character => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            })[character]);
        }

        function inlineArgument(value) {
            return JSON.stringify(String(value))
                .replace(/&/g, "&amp;")
                .replace(/"/g, "&quot;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;");
        }

        // ==========================================
        // 2. APPLICATION STATE
        // ==========================================
        var state = {
            currency: 'PKR',
            activeCategory: 'All',
            onlyBestSellers: false,
            wishlist: [],
            cart: []
        };

        var FREE_SHIP_PKR = 5000;
        var FREE_SHIP_USD = 15;
        var SHIP_FEE_PKR = 250;
        var SHIP_FEE_USD = 2;

        // ==========================================
        // 3. CURRENCY & PRICE FORMATTING
        // ==========================================
        function formatProductPrice(item) {
            return state.currency === 'PKR'
                ? `Rs. ${item.pricePKR.toLocaleString()}`
                : `$${item.priceUSD.toFixed(2)}`;
        }

        function formatCurrency(pkr, usd) {
            return state.currency === 'PKR'
                ? `Rs. ${pkr.toLocaleString()}`
                : `$${usd.toFixed(2)}`;
        }

        // ==========================================
        // 4. FILTERING & PRODUCT GRID RENDERING
        // ==========================================
        function setCategoryFilter(category) {
            state.activeCategory = category;
            state.onlyBestSellers = false;
            updateFilterPills();
            renderProducts();
        }

        function navigateAndFilter(category, bestSellers = false) {
            state.activeCategory = category;
            state.onlyBestSellers = bestSellers;
            updateFilterPills();
            renderProducts();
            document.getElementById('shop-collection').scrollIntoView({ behavior: 'smooth' });
        }

        function resetFilters() {
            state.activeCategory = 'All';
            state.onlyBestSellers = false;
            updateFilterPills();
            renderProducts();
        }

        function renderCategoryPills(categories) {
            const container = document.getElementById('category-pills');
            if (!container) return;
            const allButton = `
                <button onclick="setCategoryFilter('All')" data-category="All" class="filter-pill shrink-0 px-5 py-2.5 rounded-full text-base font-bold whitespace-nowrap border-2 border-navy-800 bg-navy-800 text-sunny-400 transition-all">
                    All Essentials
                </button>`;
            const categoryButtons = categories.map(category => {
                const name = escapeHtml(category.name);
                const argument = inlineArgument(category.name);
                return `
                    <button onclick="setCategoryFilter(${argument})" data-category="${name}" class="filter-pill shrink-0 px-5 py-2.5 rounded-full text-base font-semibold whitespace-nowrap border-2 border-navy-800 bg-butter-50 text-navy-800 hover:bg-sunny-300 transition-all">
                        ${name}
                    </button>`;
            }).join("");
            container.innerHTML = allButton + categoryButtons;
            updateFilterPills();
        }

        function updateFilterPills() {
            document.querySelectorAll('.filter-pill').forEach(btn => {
                const cat = btn.getAttribute('data-category');
                if (cat === state.activeCategory && !state.onlyBestSellers) {
                    btn.className = "filter-pill shrink-0 px-5 py-2.5 rounded-full text-base font-bold whitespace-nowrap border-2 border-navy-800 bg-navy-800 text-sunny-400 transition-all";
                } else {
                    btn.className = "filter-pill shrink-0 px-5 py-2.5 rounded-full text-base font-semibold whitespace-nowrap border-2 border-navy-800 bg-butter-50 text-navy-800 hover:bg-sunny-300 transition-all";
                }
            });
        }

        function renderProducts() {
            const grid = document.getElementById('product-grid');
            const emptyState = document.getElementById('empty-products');
            const statusBar = document.getElementById('filter-status-bar');
            const statusText = document.getElementById('filter-status-text');

            const filtered = PRODUCTS.filter(p => {
                const matchCat = state.activeCategory === 'All' || p.category === state.activeCategory || (state.activeCategory === 'Cats' && p.petTag === 'Cat') || (state.activeCategory === 'Dogs' && p.petTag === 'Dog');
                const matchBest = !state.onlyBestSellers || p.bestSeller;
                return matchCat && matchBest;
            });

            if (state.onlyBestSellers) {
                statusBar.classList.remove('hidden');
                statusText.textContent = `★ Showing Best Sellers (${filtered.length} items)`;
            } else {
                statusBar.classList.add('hidden');
            }

            if (filtered.length === 0) {
                grid.innerHTML = '';
                emptyState.classList.remove('hidden');
                return;
            }

            emptyState.classList.add('hidden');
            grid.innerHTML = filtered.map(product => {
                const isWishlisted = state.wishlist.includes(product.id);
                const petBadgeClass = product.petTag === 'Dog'
                    ? 'bg-sunny-300 text-navy-800'
                    : 'bg-skybrand-400 text-white';
                return `
                <article class="group bg-butter-50 rounded-3xl border-2 border-navy-800 shadow-cartoon hover:shadow-cartoon-lg hover:-translate-y-1 transition-all duration-200 flex flex-col overflow-hidden">
                    <div class="relative aspect-square bg-white border-b-2 border-navy-800 overflow-hidden">
                        <img
                            src="${escapeHtml(product.image)}"
                            alt="${escapeHtml(product.name)}"
                            onerror="this.onerror=null;this.src='https://placehold.co/600x600/FFFCE6/1E2B4D?text=${product.fallbackText}';"
                            class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        >

                        <span class="absolute top-3 left-3 px-3 py-1 rounded-full text-xs font-extrabold border-2 border-navy-800 ${petBadgeClass} shadow-cartoon-sm">
                            ${product.petTag === 'Cat' ? '🐱 Cat' : product.petTag === 'Both' ? '🐾 Dogs & Cats' : '🐶 Dog'}
                        </span>

                        <button
                            onclick="toggleWishlist(${inlineArgument(product.id)})"
                            aria-label="Toggle wishlist"
                            class="absolute top-3 right-3 w-9 h-9 rounded-full bg-white hover:bg-coral-50 border-2 border-navy-800 shadow-cartoon-sm flex items-center justify-center transition-transform active:scale-90"
                        >
                            <svg class="w-4 h-4 ${isWishlisted ? 'text-coral-500 fill-coral-500' : 'text-navy-800'}" fill="${isWishlisted ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.4" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z"/>
                            </svg>
                        </button>

                        
                        
                        <button
                            onclick="openQuickView(${inlineArgument(product.id)})"
                            class="absolute bottom-3 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-white/95 hover:bg-sunny-400 text-navy-800 text-xs font-extrabold border-2 border-navy-800 shadow-cartoon-sm opacity-95 sm:opacity-0 sm:group-hover:opacity-100 transition-all whitespace-nowrap"
                        >
                            👀 Quick View
                        </button>
                    </div>

                    <div class="p-4 sm:p-5 flex-1 flex flex-col justify-between">
                        <div>
                            <div class="flex items-center justify-between gap-2 mb-1.5">
                                <span class="text-[11px] font-extrabold uppercase tracking-wider text-skybrand-600">${escapeHtml(product.badge)}</span>
                                <span class="text-xs font-extrabold text-navy-800 flex items-center gap-1">
                                    <span class="text-sunny-400">★</span> ${product.rating} <span class="text-navy-700/60">(${product.reviews})</span>
                                </span>
                            </div>

                            <h3 onclick="openQuickView(${inlineArgument(product.id)})" class="font-display font-bold text-lg text-navy-800 leading-snug hover:text-skybrand-600 cursor-pointer transition-colors mb-2">
                                ${escapeHtml(product.name)}
                            </h3>
                        </div>

                        <div class="pt-3 mt-2 border-t-2 border-butter-200 flex items-center justify-between gap-2">
                            <span class="font-display font-bold text-xl text-navy-800">${formatProductPrice(product)}</span>

                            <button
                                onclick="addToCart(${inlineArgument(product.id)})"
                                class="px-4 py-2 rounded-xl bg-skybrand-500 hover:bg-skybrand-400 active:scale-95 text-white text-xs sm:text-sm font-display font-bold border-2 border-navy-800 shadow-cartoon-sm transition-all"
                            >
                                + Add to Bag
                            </button>
                        </div>
                    </div>
                </article>
                `;
            }).join('');
        }

        // ==========================================
        // 5. WISHLIST
        // ==========================================
        async function toggleWishlist(productId) {
            const idx = state.wishlist.indexOf(productId);
            const product = PRODUCTS.find(p => p.id === productId);
            if (idx > -1) {
                state.wishlist.splice(idx, 1);
                showToast(`Removed "${product.name}" from saved favorites`);
                if (authenticatedCustomer) await fetch(`/api/wishlist/${productId}`, { method: "DELETE", credentials: "include" });
            } else {
                state.wishlist.push(productId);
                showToast(`♥ Saved "${product.name}" to favorites!`);
                if (authenticatedCustomer) await fetch(`/api/wishlist/${productId}`, { method: "POST", credentials: "include" });
            }
            if (!authenticatedCustomer) localStorage.setItem("petsPalaceWishlist", JSON.stringify(state.wishlist));
            updateWishlistBadge();
            renderProducts();
            renderWishlist();
        }

        function updateWishlistBadge() {
            document.getElementById('wishlist-badge').textContent = state.wishlist.length;
        }

        function openWishlist() {
            document.getElementById('wishlist-overlay').classList.remove('hidden');
            document.getElementById('wishlist-drawer').classList.remove('translate-x-full');
            renderWishlist();
        }

        function closeWishlist() {
            document.getElementById('wishlist-overlay').classList.add('hidden');
            document.getElementById('wishlist-drawer').classList.add('translate-x-full');
        }

        function renderWishlist() {
            const container = document.getElementById('wishlist-items-container');
            if (state.wishlist.length === 0) {
                container.innerHTML = `
                    <div class="text-center py-16 space-y-3">
                        <div class="text-4xl">💛</div>
                        <h3 class="font-display font-bold text-xl text-navy-800">No saved favorites yet</h3>
                        <p class="text-xs font-semibold text-navy-700">Tap the heart icon on any product to save it here for your pet.</p>
                    </div>
                `;
                return;
            }

            container.innerHTML = state.wishlist.map(id => {
                const p = PRODUCTS.find(item => item.id === id);
                if (!p) return '';
                return `
                    <div class="flex items-center gap-3.5 bg-white p-3.5 rounded-2xl border-2 border-navy-800 shadow-cartoon-sm">
                        <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" class="w-16 h-16 rounded-xl object-cover border border-navy-800 shrink-0">
                        <div class="flex-1 min-w-0">
                            <h4 class="font-display font-bold text-sm text-navy-800 truncate">${escapeHtml(p.name)}</h4>
                            <p class="text-xs font-extrabold text-skybrand-600 mt-0.5">${formatProductPrice(p)}</p>
                            <div class="flex items-center gap-2 mt-2">
                                <button onclick="addToCart(${inlineArgument(p.id)}); closeWishlist();" class="px-3 py-1 rounded-lg bg-sunny-400 text-navy-800 text-xs font-extrabold border border-navy-800">Move to Bag</button>
                                <button onclick="toggleWishlist(${inlineArgument(p.id)})" class="text-xs font-bold text-coral-500 hover:underline">Remove</button>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        }

        // ==========================================
        // 6. QUICK-VIEW MODAL
        // ==========================================
        function openQuickView(productId) {
            const p = PRODUCTS.find(item => item.id === productId);
            if (!p) return;

            quickViewImages = p.images.length ? p.images : [p.image];
            quickViewImageIndex = 0;
            const modal = document.getElementById('quickview-modal');
            const content = document.getElementById('quickview-content');

            content.innerHTML = `
                <div class="quickview-image-panel relative bg-white aspect-square md:aspect-auto border-b-2 md:border-b-0 md:border-r-2 border-navy-800">
                    <img id="quickview-image" src="${escapeHtml(quickViewImages[0])}" alt="${escapeHtml(p.name)}" onerror="this.onerror=null;this.src='https://placehold.co/600x600/FFFCE6/1E2B4D?text=${p.fallbackText}';" class="w-full h-full object-cover">
                    ${quickViewImages.length > 1 ? `
                        <button onclick="changeQuickViewImage(-1)" aria-label="Previous product photo" class="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 border-2 border-navy-800 font-extrabold text-navy-800 shadow-cartoon-sm">‹</button>
                        <button onclick="changeQuickViewImage(1)" aria-label="Next product photo" class="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 border-2 border-navy-800 font-extrabold text-navy-800 shadow-cartoon-sm">›</button>
                        <span id="quickview-image-count" aria-live="polite" class="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-white/95 border border-navy-800 text-xs font-extrabold text-navy-800">1 / ${quickViewImages.length}</span>
                    ` : ""}
                    <span class="absolute top-4 left-4 px-3 py-1 rounded-full text-xs font-extrabold border-2 border-navy-800 ${p.petTag === 'Dog' ? 'bg-sunny-300 text-navy-800' : 'bg-skybrand-400 text-white'}">
                        ${p.petTag === 'Dog' ? '🐶 Dog Essential' : '🐱 Cat Favorite'}
                    </span>
                </div>
                <div class="quickview-details p-6 sm:p-7">
                    <div class="quickview-details-header flex items-center justify-between mb-2">
                        <span class="text-xs font-extrabold uppercase tracking-wider text-skybrand-600">${escapeHtml(p.badge)}</span>
                        <button onclick="closeQuickView()" aria-label="Close quick view" class="w-8 h-8 rounded-full bg-white border-2 border-navy-800 font-bold text-navy-800 hover:bg-coral-100">✕</button>
                    </div>
                    <div class="quickview-details-scroll">
                        <h3 class="font-display font-bold text-2xl text-navy-800 mb-2">${escapeHtml(p.name)}</h3>
                        <div class="flex items-center gap-2 text-xs font-extrabold mb-4">
                            <span class="text-sunny-400 text-base">${"★".repeat(Math.round(p.rating))}${"☆".repeat(5 - Math.round(p.rating))}</span>
                            <span>${p.reviews ? `${p.rating} (${p.reviews} reviews)` : "No reviews yet"}</span>
                        </div>
                        <p class="text-sm text-navy-700 font-medium leading-relaxed mb-4">${escapeHtml(p.description)}</p>
                        <ul class="space-y-1.5 mb-6 bg-white p-3.5 rounded-2xl border-2 border-navy-800">
                            ${p.highlights.map(h => `<li class="text-xs font-bold text-navy-800 flex items-center gap-2"><span class="text-skybrand-500">✔</span> ${escapeHtml(h)}</li>`).join('')}
                        </ul>
                    </div>
                    <div class="quickview-details-footer flex items-center justify-between gap-4 pt-3 border-t-2 border-butter-200">
                        <div>
                            <span class="text-[11px] font-bold text-navy-700 block">Price</span>
                            <span class="font-display font-bold text-2xl text-navy-800">${formatProductPrice(p)}</span>
                        </div>
                        <button onclick="addToCart(${inlineArgument(p.id)}); closeQuickView();" class="flex-1 py-3.5 px-5 rounded-2xl bg-skybrand-500 hover:bg-skybrand-400 text-white font-display font-bold text-base border-2 border-navy-800 shadow-cartoon">
                            + Add to Bag
                        </button>
                    </div>
                </div>
            `;

            modal.classList.remove('hidden');
            modal.classList.add('flex');
        }

        function changeQuickViewImage(direction) {
            if (quickViewImages.length < 2) return;
            quickViewImageIndex = (quickViewImageIndex + direction + quickViewImages.length) % quickViewImages.length;
            document.getElementById('quickview-image').src = quickViewImages[quickViewImageIndex];
            document.getElementById('quickview-image-count').textContent = `${quickViewImageIndex + 1} / ${quickViewImages.length}`;
        }

        function closeQuickView() {
            const modal = document.getElementById('quickview-modal');
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        }

        // ==========================================
        // 7. SHOPPING CART & EXPRESS CHECKOUT
        // ==========================================
        function getProductById(id) {
            return PRODUCTS.find(p => String(p.id) === String(id));
        }

        function openCart() {
            document.getElementById('cart-overlay').classList.remove('hidden');
            document.getElementById('cart-drawer').classList.remove('translate-x-full');
            renderCart();
        }

        function closeCart() {
            document.getElementById('cart-overlay').classList.add('hidden');
            document.getElementById('cart-drawer').classList.add('translate-x-full');
        }

        async function addToCart(productId) {
            const item = getProductById(productId);
            if (!item || item.stock <= 0) { showToast("This product is currently out of stock."); return; }
            const existing = state.cart.find(item => item.id === productId);
            if (existing) {
                existing.qty += 1;
            } else {
                state.cart.push({ id: productId, qty: 1 });
            }
            if (existing && existing.qty > item.stock) { existing.qty = item.stock; showToast(`Only ${item.stock} units are available.`); }
            if (!authenticatedCustomer) localStorage.setItem("petsPalaceCart", JSON.stringify(state.cart));
            else {
                const response = await fetch("/api/cart", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId, quantity: existing ? existing.qty : 1, mode: "set" }) });
                if (!response.ok) { const data = await response.json(); showToast(data.message || "Unable to update cart"); return; }
            }
            updateCartBadge();
            renderCart();
            showToast(`Added "${item.name}" to your bag!`);
        }

        async function updateQuantity(productId, delta) {
            const idx = state.cart.findIndex(item => item.id === productId);
            if (idx === -1) return;
            state.cart[idx].qty += delta;
            if (state.cart[idx].qty <= 0) {
                state.cart.splice(idx, 1);
            }
            if (!authenticatedCustomer) localStorage.setItem("petsPalaceCart", JSON.stringify(state.cart));
            else {
                if (state.cart[idx]) await fetch("/api/cart", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId, quantity: state.cart[idx].qty }) });
                else await fetch(`/api/cart/${productId}`, { method: "DELETE", credentials: "include" });
            }
            updateCartBadge();
            renderCart();
        }

        function updateCartBadge() {
            const total = state.cart.reduce((sum, i) => sum + i.qty, 0);
            const badge = document.getElementById('cart-badge');
            badge.textContent = total;
            badge.classList.add('scale-125');
            setTimeout(() => badge.classList.remove('scale-125'), 200);
        }

        function renderCart() {
            const container = document.getElementById('cart-items-container');
            const footer = document.getElementById('cart-footer');
            const countEl = document.getElementById('drawer-item-count');
            const subtotalEl = document.getElementById('cart-subtotal');
            const shippingEl = document.getElementById('cart-shipping');
            const totalEl = document.getElementById('cart-total');
            const progText = document.getElementById('shipping-progress-text');
            const progBar = document.getElementById('shipping-progress-bar');

            footer.classList.remove('hidden');
            const totalQty = state.cart.reduce((sum, i) => sum + i.qty, 0);
            countEl.textContent = `${totalQty} ${totalQty === 1 ? 'item' : 'items'}`;

            if (state.cart.length === 0) {
                container.innerHTML = `
                    <div class="text-center py-14 space-y-3">
                        <div class="text-5xl">🐶🐱</div>
                        <h3 class="font-display font-bold text-xl text-navy-800">Your bag is waiting for treats!</h3>
                        <p class="text-xs font-semibold text-navy-700 max-w-xs mx-auto">Add cloud beds, feather wands, or tasty dental chews for your furry friend.</p>
                        <button onclick="closeCart()" class="mt-2 px-5 py-2.5 rounded-xl bg-sunny-400 text-navy-800 text-xs font-extrabold border-2 border-navy-800 shadow-cartoon-sm">Browse Store</button>
                    </div>
                `;
                subtotalEl.textContent = formatCurrency(0, 0);
                shippingEl.textContent = formatCurrency(0, 0);
                totalEl.textContent = formatCurrency(0, 0);
                progBar.style.width = '0%';
                progText.textContent = `Add ${formatCurrency(FREE_SHIP_PKR, FREE_SHIP_USD)} more for FREE Nationwide Delivery!`;
                return;
            }

            let subPKR = 0;
            let subUSD = 0;

            container.innerHTML = state.cart.map(entry => {
                const p = getProductById(entry.id);
                if (!p) return '';
                subPKR += p.pricePKR * entry.qty;
                subUSD += p.priceUSD * entry.qty;

                return `
                    <div class="flex gap-2.5 bg-white p-2.5 rounded-xl border-2 border-navy-800 shadow-cartoon-sm">
                        <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" class="w-14 h-14 rounded-lg object-cover border border-navy-800 shrink-0">
                        <div class="flex-1 min-w-0 flex flex-col justify-between">
                            <div>
                                <h4 class="font-display font-bold text-sm text-navy-800 truncate">${escapeHtml(p.name)}</h4>
                                <p class="text-xs font-extrabold text-skybrand-600 mt-0.5">${formatProductPrice(p)}</p>
                            </div>
                            <div class="flex items-center justify-between mt-1">
                                <div class="inline-flex items-center bg-butter-100 rounded-xl border-2 border-navy-800">
                                    <button onclick="updateQuantity(${inlineArgument(p.id)}, -1)" class="w-6 h-6 font-extrabold text-navy-800 hover:bg-sunny-300 rounded-l-lg">−</button>
                                    <span class="px-2 text-xs font-extrabold text-navy-800">${entry.qty}</span>
                                    <button onclick="updateQuantity(${inlineArgument(p.id)}, 1)" class="w-6 h-6 font-extrabold text-navy-800 hover:bg-sunny-300 rounded-r-lg">+</button>
                                </div>
                                <button onclick="updateQuantity(${inlineArgument(p.id)}, -${entry.qty})" class="text-[11px] font-extrabold text-coral-500 hover:underline">Remove</button>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');

            const unlocked = state.currency === 'PKR' ? subPKR >= FREE_SHIP_PKR : subUSD >= FREE_SHIP_USD;
            const remPKR = Math.max(0, FREE_SHIP_PKR - subPKR);
            const remUSD = Math.max(0, FREE_SHIP_USD - subUSD);
            const pct = state.currency === 'PKR'
                ? Math.min(100, (subPKR / FREE_SHIP_PKR) * 100)
                : Math.min(100, (subUSD / FREE_SHIP_USD) * 100);

            progBar.style.width = `${pct}%`;
            if (unlocked) {
                progText.innerHTML = `🎉 You unlocked <span class="text-skybrand-600 underline">FREE Nationwide Delivery!</span>`;
                shippingEl.textContent = 'FREE';
            } else {
                progText.innerHTML = `Add <strong>${formatCurrency(remPKR, remUSD)}</strong> more for FREE delivery!`;
                shippingEl.textContent = formatCurrency(SHIP_FEE_PKR, SHIP_FEE_USD);
            }

            const totalPKR = subPKR + (unlocked ? 0 : SHIP_FEE_PKR);
            const totalUSD = subUSD + (unlocked ? 0 : SHIP_FEE_USD);
            subtotalEl.textContent = formatCurrency(subPKR, subUSD);
            totalEl.textContent = formatCurrency(totalPKR, totalUSD);
        }

        function openExpressCheckout() {
            if (state.cart.length === 0) return;
            const container = document.getElementById('cart-items-container');
            const footer = document.getElementById('cart-footer');
            footer.classList.add('hidden');

            container.innerHTML = `
                <form onsubmit="confirmExpressOrder(event)" class="bg-white p-5 rounded-3xl border-2 border-navy-800 shadow-cartoon space-y-4">
                    <div class="flex items-center justify-between border-b-2 border-butter-200 pb-3">
                        <h3 class="font-display font-bold text-lg text-navy-800">⚡ Express Delivery Details</h3>
                        <button type="button" onclick="renderCart()" class="text-xs font-extrabold text-skybrand-600 underline">← Back to Bag</button>
                    </div>
                    <div>
                        <label class="block text-xs font-extrabold text-navy-800 mb-1">Pet Parent Full Name</label>
                        <input type="text" required placeholder="Your full name" class="w-full px-3.5 py-2.5 rounded-xl bg-butter-50 border-2 border-navy-800 text-sm font-semibold outline-none">
                    </div>
                    <div>
                        <label class="block text-xs font-extrabold text-navy-800 mb-1">Phone / WhatsApp Number</label>
                        <input type="tel" required placeholder="+92 300 1234567" class="w-full px-3.5 py-2.5 rounded-xl bg-butter-50 border-2 border-navy-800 text-sm font-semibold outline-none">
                    </div>
                    <div>
                        <label class="block text-xs font-extrabold text-navy-800 mb-1">City & Delivery Address</label>
                        <input type="text" required placeholder="House number, street, city" class="w-full px-3.5 py-2.5 rounded-xl bg-butter-50 border-2 border-navy-800 text-sm font-semibold outline-none">
                    </div>
                    <div class="bg-butter-200 p-3 rounded-xl border border-navy-800 text-xs font-bold text-navy-800">
                        💵 Payment Method: <strong>Cash on Delivery (COD)</strong>
                    </div>
                    <button type="submit" class="w-full py-3.5 rounded-2xl bg-coral-500 hover:bg-coral-400 text-white font-display font-bold text-base border-2 border-navy-800 shadow-cartoon">
                        Confirm Royal Order 🐾
                    </button>
                </form>
            `;
        }

        async function confirmExpressOrder(e) {
            e.preventDefault();
            const fields = e.target.querySelectorAll("input");
            const fullName = fields[0]?.value?.trim();
            const phone = fields[1]?.value?.trim();
            const address = fields[2]?.value?.trim();
            if (!fullName || !phone || !address) { showToast("Please complete all delivery details."); return; }
            const items = state.cart.map(item => ({ productId: item.id, quantity: item.qty }));
            try {
                const endpoint = authenticatedCustomer ? "/api/orders" : "/api/orders/guest-cod";
                const response = await fetch(endpoint, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fullName, phone, address, items }) });
                const result = await response.json();
                if (!response.ok) throw new Error(result.message || "Unable to place order");
                if (authenticatedCustomer) {
                    await Promise.all(items.map(item => fetch(`/api/cart/${item.productId}`, { method: "DELETE", credentials: "include" })));
                }
                state.cart = [];
                if (!authenticatedCustomer) localStorage.removeItem("petsPalaceCart");
                updateCartBadge();
                document.getElementById("cart-items-container").innerHTML = `
                    <div class="bg-white p-6 rounded-3xl border-2 border-navy-800 shadow-cartoon text-center space-y-4">
                        <div class="w-16 h-16 rounded-full bg-sunny-400 border-2 border-navy-800 flex items-center justify-center text-3xl mx-auto">🎉</div>
                        <h3 class="font-display font-bold text-2xl text-navy-800">Order ${result.order.orderNumber} received!</h3>
                        <p class="text-sm font-semibold text-navy-700">Your Cash on Delivery order was saved successfully.</p>
                        <button onclick="closeCart(); renderCart();" class="w-full py-3 rounded-2xl bg-skybrand-500 text-white font-display font-bold border-2 border-navy-800 shadow-cartoon-sm">Continue Shopping</button>
                    </div>`;
                showToast("Your order has been saved!");
            } catch (error) { showToast(error.message || "Checkout failed. Please try again."); }
        }

        // ==========================================
        // 8. UI HELPERS & INITIALIZATION
        // ==========================================
        async function handleNewsletter(e) {
            e.preventDefault();
            const inp = document.getElementById('newsletter-email');
            if (!inp.value) return;
            try {
                const response = await fetch("/api/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: inp.value }) });
                const data = await response.json();
                if (!response.ok) throw new Error(data.message || "Unable to subscribe");
                showToast("Welcome to Pets Palace! You're subscribed.");
                inp.value = "";
            } catch (error) { showToast(error.message || "Unable to subscribe"); }
        }

        var toastTimer;
        function showToast(msg) {
            const toast = document.getElementById('toast-notification');
            document.getElementById('toast-message').textContent = msg;
            toast.classList.remove('hidden');
            toast.classList.add('flex');
            clearTimeout(toastTimer);
            toastTimer = setTimeout(() => {
                toast.classList.add('hidden');
                toast.classList.remove('flex');
            }, 3000);
        }

        document.getElementById('quickview-modal').addEventListener('click', function(e) {
            if (e.target === this) closeQuickView();
        });

        function renderCustomerReviews(reviews) {
            const grid = document.getElementById("review-grid");
            if (!reviews.length) {
                grid.innerHTML = '<p class="text-center text-sm font-semibold text-navy-700 md:col-span-3">No customer reviews have been published yet.</p>';
                return;
            }
            grid.innerHTML = reviews.map(review => {
                const rating = Math.min(5, Math.max(0, Number(review.rating) || 0));
                const stars = "★".repeat(rating) + "☆".repeat(5 - rating);
                const date = new Date(review.createdAt);
                return `
                    <article class="bg-white p-6 rounded-3xl border-2 border-navy-800 shadow-cartoon">
                        <div class="flex items-center justify-between gap-3 mb-4">
                            <span class="text-sunny-400 text-lg tracking-wider">${stars}</span>
                            <time class="text-xs font-semibold text-navy-700">${Number.isNaN(date.getTime()) ? "" : escapeHtml(date.toLocaleDateString())}</time>
                        </div>
                        <p class="text-sm text-navy-800 font-medium leading-relaxed mb-4">${escapeHtml(review.comment || "")}</p>
                        <p class="font-display font-bold text-sm text-navy-800">${escapeHtml(review.customerName)}</p>
                        <p class="text-xs font-bold text-skybrand-600">${escapeHtml(review.productName)}</p>
                    </article>`;
            }).join("");
        }

        async function loadDatabaseStore() {
            try {
                const meResponse = await fetch("/api/auth/me", { credentials: "include" });
                authenticatedCustomer = meResponse.ok;

                const [productsResponse, settingsResponse, reviewsResponse, categoriesResponse, guestCart, guestWishlist] = await Promise.all([
                    fetch("/api/products"),
                    fetch("/api/store-settings"),
                    fetch("/api/reviews"),
                    fetch("/api/categories"),
                    Promise.resolve(JSON.parse(localStorage.getItem("petsPalaceCart") || "[]")),
                    Promise.resolve(JSON.parse(localStorage.getItem("petsPalaceWishlist") || "[]"))
                ]);
                const productsData = await productsResponse.json();
                if (!productsResponse.ok) throw new Error(productsData.message || "Unable to load products");
                const settingsData = await settingsResponse.json();
                if (!settingsResponse.ok) throw new Error(settingsData.message || "Unable to load store settings");
                const reviewsData = await reviewsResponse.json();
                if (!reviewsResponse.ok) throw new Error(reviewsData.message || "Unable to load customer reviews");
                const categoriesData = await categoriesResponse.json();
                if (!categoriesResponse.ok) throw new Error(categoriesData.message || "Unable to load categories");
                PRODUCTS = (productsData.products || []).map(normalizeProduct);
                renderCustomerReviews(reviewsData.reviews || []);
                renderCategoryPills(categoriesData.categories || []);
                FREE_SHIP_PKR = Number(settingsData.settings?.freeShippingThreshold || FREE_SHIP_PKR);
                SHIP_FEE_PKR = Number(settingsData.settings?.shippingFee ?? SHIP_FEE_PKR);
                const threshold = `PKR ${FREE_SHIP_PKR.toLocaleString()}`;
                document.getElementById("free-ship-threshold").textContent = threshold;
                document.getElementById("footer-free-ship").textContent = threshold;

                if (authenticatedCustomer) {
                    const [cartResponse, wishlistResponse] = await Promise.all([
                        fetch("/api/cart", { credentials: "include" }),
                        fetch("/api/wishlist", { credentials: "include" })
                    ]);
                    const cartData = await cartResponse.json();
                    const wishlistData = await wishlistResponse.json();
                    state.cart = (cartData.cart?.items || [])
                        .filter(line => line.product)
                        .map(line => ({ id: line.product._id, qty: line.quantity }));
                    state.wishlist = (wishlistData.wishlist?.products || []).map(p => p._id);

                    for (const line of guestCart) {
                        await fetch("/api/cart", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId: line.id, quantity: line.qty }) });
                    }
                    for (const productId of guestWishlist) {
                        await fetch(`/api/wishlist/${productId}`, { method: "POST", credentials: "include" });
                    }
                    if (guestCart.length || guestWishlist.length) {
                        localStorage.removeItem("petsPalaceCart");
                        localStorage.removeItem("petsPalaceWishlist");
                        const refreshedCart = await (await fetch("/api/cart", { credentials: "include" })).json();
                        const refreshedWishlist = await (await fetch("/api/wishlist", { credentials: "include" })).json();
                        state.cart = (refreshedCart.cart?.items || []).filter(line => line.product).map(line => ({ id: line.product._id, qty: line.quantity }));
                        state.wishlist = (refreshedWishlist.wishlist?.products || []).map(p => p._id);
                    }
                } else {
                    const validProductIds = new Set(PRODUCTS.map(p => String(p.id)));
                    state.cart = guestCart.filter(line => validProductIds.has(String(line.id)));
                    state.wishlist = guestWishlist.filter(id => validProductIds.has(String(id)));
                }
            } catch (error) {
                showToast(error.message || "Unable to connect to the store");
            }
            renderProducts();
            updateWishlistBadge();
            updateCartBadge();
            renderCart();
        }

        Object.assign(window, {
            setCategoryFilter, navigateAndFilter, resetFilters,
            toggleWishlist, openWishlist, closeWishlist, openQuickView, changeQuickViewImage, closeQuickView,
            addToCart, updateQuantity, openCart, closeCart,
            openExpressCheckout, confirmExpressOrder, handleNewsletter,
            renderCart
        });
        loadDatabaseStore();