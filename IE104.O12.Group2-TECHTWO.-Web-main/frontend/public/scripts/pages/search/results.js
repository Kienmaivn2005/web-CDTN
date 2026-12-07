// Thêm "active" vào app-bar__element
const appbarEle = document.querySelectorAll('.app-bar__element');
if (appbarEle[2]) appbarEle[2].classList.add('active');

function updateQueryAndReload(updates) {
    const url = new URL(window.location.href);
    Object.entries(updates).forEach(([key, val]) => {
        if (val === null || val === undefined || val === '') {
            url.searchParams.delete(key);
        } else {
            url.searchParams.set(key, val);
        }
    });
    url.searchParams.delete('page');
    window.location.href = url.toString();
}

const filterItems = document.querySelectorAll('.seacrh-result__filter-normal__content');
let selectedFilterItem = null;

filterItems.forEach(item => {
    item.addEventListener('click', (event) => {
        if (event.target.closest('.dropdown-content')) return;
        if (selectedFilterItem && selectedFilterItem !== item) {
            const prevDropdownContent = selectedFilterItem.querySelector('.dropdown-content');
            if (prevDropdownContent) prevDropdownContent.style.display = 'none';
        }

        filterItems.forEach(originalItem => {
            originalItem.style.borderColor = '';
            originalItem.style.color = '';
        });

        item.style.borderColor = 'var(--primary-color-1)';
        item.style.color = 'var(--primary-color-1)';

        const dropdownContent = item.querySelector('.dropdown-content');
        if (dropdownContent) {
            dropdownContent.style.display = dropdownContent.style.display === 'flex' ? 'none' : 'flex';
        }
        selectedFilterItem = item;
    });
});

document.body.addEventListener('click', function (event) {
    const isFilterItem = event.target.closest('.seacrh-result__filter-normal__content');
    if (!isFilterItem) {
        filterItems.forEach(originalItem => {
            originalItem.style.borderColor = '';
            originalItem.style.color = '';
            const dropdownContent = originalItem.querySelector('.dropdown-content');
            if (dropdownContent) dropdownContent.style.display = 'none';
        });
        selectedFilterItem = null;
    }
});

// Price filter buttons
const applyPriceBtn = document.getElementById('apply-price-filter');
const clearPriceBtn = document.getElementById('clear-price-filter');
if (applyPriceBtn) {
    applyPriceBtn.addEventListener('click', () => {
        const checked = document.querySelector('input[name="priceRange"]:checked');
        updateQueryAndReload({ priceRange: checked ? checked.value : '' });
    });
}
if (clearPriceBtn) {
    clearPriceBtn.addEventListener('click', () => {
        updateQueryAndReload({ priceRange: '' });
    });
}

// Brand filter dropdown buttons
const applyBrandBtn = document.getElementById('apply-brand-filter');
const clearBrandBtn = document.getElementById('clear-brand-filter');
if (applyBrandBtn) {
    applyBrandBtn.addEventListener('click', () => {
        const checked = document.querySelector('input[name="brandFilter"]:checked');
        updateQueryAndReload({ brand: checked ? checked.value : '' });
    });
}
if (clearBrandBtn) {
    clearBrandBtn.addEventListener('click', () => {
        updateQueryAndReload({ brand: '' });
    });
}

// Brand logo quick-filter
document.querySelectorAll('.seacrh-result__filter-brand__content[data-brand]').forEach(card => {
    card.addEventListener('click', () => {
        const brand = card.getAttribute('data-brand');
        const currentUrl = new URL(window.location.href);
        const currentBrand = currentUrl.searchParams.get('brand') || '';
        updateQueryAndReload({ brand: currentBrand.toLowerCase() === brand.toLowerCase() ? '' : brand });
    });
});

// Discount checkbox
const discountCheck = document.getElementById('form-check-input__discount');
if (discountCheck) {
    discountCheck.addEventListener('change', () => {
        updateQueryAndReload({ discount: discountCheck.checked ? 'true' : '' });
    });
}

const discountCheckPhone = document.getElementById('form-check-input__discount-phone');
if (discountCheckPhone) {
    discountCheckPhone.addEventListener('change', () => {
        updateQueryAndReload({ discount: discountCheckPhone.checked ? 'true' : '' });
    });
}

// Sort dropdown
const sortItem = document.querySelector('.seacrh-result__sort');
if (sortItem) {
    sortItem.addEventListener('click', (event) => {
        if (event.target.closest('.dropdown-content--sort')) return;
        const dropdownContent = sortItem.querySelector('.dropdown-content--sort');
        if (dropdownContent) {
            dropdownContent.style.display = dropdownContent.style.display === 'flex' ? 'none' : 'flex';
        }
    });

    document.body.addEventListener('click', function (event) {
        if (!event.target.closest('.seacrh-result__sort')) {
            const dropdownContent = sortItem.querySelector('.dropdown-content--sort');
            if (dropdownContent) dropdownContent.style.display = 'none';
        }
    });
}

document.querySelectorAll('.sort-option').forEach(radio => {
    radio.addEventListener('change', () => {
        updateQueryAndReload({ sort: radio.value });
    });
});

// Mobile popup filter
const modalBtn = document.getElementById('btn-filter');
const modals = document.querySelectorAll('.filter-popup');
const cancelBtn = document.getElementById('btn-filter-cancel');

if (modalBtn) {
    modalBtn.onclick = function () {
        modals.forEach(modal => modal.classList.add('show'));
    };
}
if (cancelBtn) {
    cancelBtn.onclick = function (e) {
        e.preventDefault();
        updateQueryAndReload({ priceRange: '', brand: '', discount: '', sort: '' });
    };
}
window.onclick = function (e) {
    modals.forEach(modal => {
        if (e.target === modal) modal.classList.remove('show');
    });
};
