const STORAGE_KEY = 'dk-fashion-cart';
const FALLBACK_PRODUCTS = [
  {
    id: 'city-grace', name: 'City Grace', category: 'Women', price: 120,
    image: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=700&q=80',
    description: 'A tailored statement piece designed with fluid lines, soft structure, and premium textures for effortless elegance from day to night.',
    sizes: ['XS', 'S', 'M', 'L'], stock: 10
  },
  {
    id: 'signature-form', name: 'Signature Form', category: 'Men', price: 145,
    image: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=700&q=80',
    description: 'A clean, confident essential made for everyday movement and polished evenings.',
    sizes: ['S', 'M', 'L', 'XL'], stock: 10
  },
  {
    id: 'after-dark', name: 'After Dark', category: 'Accessories', price: 68,
    image: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=700&q=80',
    description: 'A distinctive finishing piece that brings a little drama to every look.',
    sizes: ['One size'], stock: 10
  }
];

async function getProducts() {
  try {
    const response = await fetch('/api/products');
    if (!response.ok) throw new Error('Catalog unavailable');
    return await response.json();
  } catch (error) {
    return FALLBACK_PRODUCTS;
  }
}

function getCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) && saved.length ? saved : [
      {
        id: 'city-grace',
        name: 'City Grace',
        price: 120,
        qty: 1,
        image: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=700&q=80'
      }
    ];
  } catch (error) {
    return [
      {
        id: 'city-grace',
        name: 'City Grace',
        price: 120,
        qty: 1,
        image: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=700&q=80'
      }
    ];
  }
}

function saveCart(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function updateCartBadge() {
  const cartCountEls = document.querySelectorAll('.cart-count');
  const cart = getCart();
  const totalItems = cart.reduce((sum, item) => sum + Number(item.qty || 0), 0);

  cartCountEls.forEach((element) => {
    element.textContent = `Cart (${totalItems})`;
  });
}

function addToCart(productName, price, image, size = 'M', productId = '', stock = Infinity) {
  const cart = getCart();
  const existingItem = cart.find((item) => item.name === productName && item.size === size);

  if (existingItem) {
    if (existingItem.qty >= stock) return false;
    existingItem.qty += 1;
  } else {
    cart.push({
      id: productId || productName.toLowerCase().replace(/\s+/g, '-'),
      name: productName,
      price: Number(price),
      qty: 1,
      image: image,
      size,
      stock
    });
  }

  saveCart(cart);
  updateCartBadge();
}

function renderCart() {
  const cartItems = document.getElementById('cart-items');
  const emptyState = document.getElementById('empty-cart');
  const subtotalEl = document.getElementById('subtotal');
  const shippingEl = document.getElementById('shipping');
  const totalEl = document.getElementById('total');

  if (!cartItems) return;

  const cart = getCart();

  if (!cart.length) {
    cartItems.innerHTML = '';
    emptyState.classList.add('visible');
    if (subtotalEl) subtotalEl.textContent = '$0';
    if (shippingEl) shippingEl.textContent = '$0';
    if (totalEl) totalEl.textContent = '$0';
    return;
  }

  emptyState.classList.remove('visible');
  cartItems.innerHTML = cart
    .map(
      (item) => `
        <article class="cart-item" data-id="${item.id}">
          <img src="${item.image}" alt="${item.name}" />
          <div>
            <h3>${item.name}</h3>
            <p>Qty: ${item.qty}</p>
            <p>Size: ${item.size || 'M'}</p>
          </div>
          <div class="item-actions">
            <strong>$${(item.price * item.qty).toFixed(2)}</strong>
            <button class="remove-item" data-id="${item.id}">Remove</button>
          </div>
        </article>
      `
    )
    .join('');

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const shipping = subtotal > 0 ? 18 : 0;
  const total = subtotal + shipping;

  if (subtotalEl) subtotalEl.textContent = `$${subtotal.toFixed(2)}`;
  if (shippingEl) shippingEl.textContent = `$${shipping.toFixed(2)}`;
  if (totalEl) totalEl.textContent = `$${total.toFixed(2)}`;
}

function setupNewsletterForms() {
  document.querySelectorAll('.newsletter-form').forEach((form) => {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const message = form.parentElement.querySelector('.success-message');
      if (message) {
        message.classList.add('visible');
        message.textContent = 'Thanks for joining the DK insider list!';
      }
      form.reset();
    });
  });
}

function setupProductPage() {
  const qtyInput = document.querySelector('#quantity-input');
  const addButton = document.querySelector('.add-to-cart-btn');

  if (!qtyInput || !addButton) return;

  const minusBtn = document.querySelector('#qty-minus');
  const plusBtn = document.querySelector('#qty-plus');

  minusBtn?.addEventListener('click', () => {
    const next = Math.max(1, Number(qtyInput.value || 1) - 1);
    qtyInput.value = next;
  });

  plusBtn?.addEventListener('click', () => {
    const next = Number(qtyInput.value || 1) + 1;
    qtyInput.value = next;
  });

  document.querySelectorAll('.size-option').forEach((button) => {
    button.addEventListener('click', () => {
      document.querySelectorAll('.size-option').forEach((option) => option.classList.remove('active'));
      button.classList.add('active');
    });
  });

  addButton.addEventListener('click', () => {
    if (addButton.disabled) return;
    const quantity = Number(qtyInput.value || 1);
    const productName = addButton.dataset.productName || 'City Grace';
    const price = Number(addButton.dataset.price || 120);
    const image = addButton.dataset.image || 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=700&q=80';
    const size = document.querySelector('.size-option.active')?.textContent.trim() || 'M';
    const productId = addButton.dataset.productId || '';
    const stock = Number(addButton.dataset.stock || 0);

    const cart = getCart();
    const existing = cart.find((item) => item.name === productName && item.size === size);

    if (existing) {
      if (existing.qty + quantity > stock) {
        const actionLabel = document.querySelector('.action-feedback');
        if (actionLabel) {
          actionLabel.textContent = `Only ${stock} item(s) available.`;
          actionLabel.style.display = 'block';
        }
        return;
      }
      existing.qty += quantity;
    } else {
      cart.push({
        id: productId || productName.toLowerCase().replace(/\s+/g, '-'),
        name: productName,
        price,
        qty: quantity,
        image,
        size,
        stock
      });
    }

    saveCart(cart);
    updateCartBadge();
    const actionLabel = document.querySelector('.action-feedback');
    if (actionLabel) {
      actionLabel.textContent = `${quantity} item(s) added to cart.`;
      actionLabel.style.display = 'block';
    }
  });
}

function renderProductCards(products) {
  const grid = document.getElementById('product-grid');
  if (!grid) return;

  grid.innerHTML = products.map((product) => `
    <article class="product-card">
      <a href="product.html?id=${encodeURIComponent(product.id)}" class="card-link">
        <img src="${product.image}" alt="${product.name}" />
      </a>
      <div class="product-copy">
        <div><span class="category">${product.category}</span><h3>${product.name}</h3><small class="stock-text">${product.stock > 0 ? `${product.stock} available` : 'Out of stock'}</small></div>
        <span class="price">$${Number(product.price).toFixed(2)}</span>
      </div>
      <div class="card-actions">
        <a href="product.html?id=${encodeURIComponent(product.id)}" class="btn btn-secondary small">View details</a>
        <button class="btn btn-primary small add-to-cart" data-product-id="${product.id}" data-product-name="${product.name}" data-price="${product.price}" data-image="${product.image}" data-size="${product.sizes[0] || 'M'}" data-stock="${product.stock}" ${product.stock <= 0 ? 'disabled' : ''}>${product.stock > 0 ? 'Add to cart' : 'Out of stock'}</button>
      </div>
    </article>
  `).join('');
  setupHomeInteractions();
}

async function setupCatalog() {
  const products = await getProducts();
  renderProductCards(products);

  const productId = new URLSearchParams(window.location.search).get('id');
  const product = products.find((item) => item.id === productId) || products[0];
  const addButton = document.querySelector('.add-to-cart-btn');
  if (!addButton || !product) return;

  document.title = `${product.name} | DK Fashion`;
  document.querySelector('.page-title').textContent = product.name;
  document.querySelector('.section-heading .eyebrow').textContent = `${product.category}'s collection`;
  document.querySelector('.product-info h2').textContent = product.name;
  document.querySelector('.product-info > p').textContent = product.description;
  document.querySelector('.current-price').textContent = `$${Number(product.price).toFixed(2)}`;
  addButton.dataset.productId = product.id;
  addButton.dataset.productName = product.name;
  addButton.dataset.price = product.price;
  addButton.dataset.image = product.image;
  addButton.dataset.stock = product.stock;
  const stock = Number(product.stock || 0);
  const stockText = document.querySelector('.product-info .stock-text');
  if (stockText) stockText.textContent = stock > 0 ? `${stock} available` : 'Out of stock';
  addButton.disabled = stock <= 0;
  addButton.textContent = stock > 0 ? 'Add to cart' : 'Out of stock';
  document.querySelectorAll('.product-gallery img').forEach((image) => { image.src = product.image; });
  const sizePicker = document.querySelector('.size-picker');
  sizePicker.innerHTML = product.sizes.map((size, index) => `<button class="size-option${index === 0 ? ' active' : ''}" type="button">${size}</button>`).join('');
  setupProductPage();
}

function setupCartPage() {
  renderCart();

  document.querySelectorAll('.remove-item').forEach((button) => {
    button.addEventListener('click', () => {
      const id = button.dataset.id;
      const cart = getCart().filter((item) => item.id !== id);
      saveCart(cart);
      renderCart();
      updateCartBadge();
    });
  });
}

function setupHomeInteractions() {
  const navToggle = document.querySelector('.nav-toggle');
  const navLinks = document.querySelector('.nav-links');
  const navActions = document.querySelector('.nav-actions');

  if (navToggle && navLinks && navActions) {
    navToggle.addEventListener('click', () => {
      navLinks.classList.toggle('open');
      navActions.classList.toggle('open');
    });
  }

  document.querySelectorAll('.add-to-cart').forEach((button) => {
    button.addEventListener('click', () => {
      addToCart(
        button.dataset.productName,
        Number(button.dataset.price || 0),
        button.dataset.image,
        button.dataset.size || 'M',
        button.dataset.productId || '',
        Number(button.dataset.stock || 0)
      );
      if (Number(button.dataset.stock || 0) > 0) {
        const currentCart = getCart();
        const currentItem = currentCart.find((item) => item.name === button.dataset.productName && item.size === (button.dataset.size || 'M'));
        if (currentItem && currentItem.qty >= Number(button.dataset.stock)) {
          button.textContent = 'Stock limit reached';
          return;
        }
      }
      button.textContent = 'Added';
      setTimeout(() => {
        button.textContent = 'Add to cart';
      }, 1200);
    });
  });
}

updateCartBadge();
setupNewsletterForms();
setupHomeInteractions();
setupCartPage();
setupCatalog();
