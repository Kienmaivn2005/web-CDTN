const menuItem = Array.from(document.querySelectorAll('.menu__item')).slice(-3)

const activeMenuItem = localStorage.getItem('activeMenuItem')
menuItem.forEach(item => {
    item.addEventListener('click', () => {
        localStorage.removeItem('activeMenuItem')
        localStorage.setItem('activeMenuItem', item.className)
    })

    if (item.className == activeMenuItem) {
        item.classList.add('active-menu-item')
        menuItem.forEach(ele => {
            if (ele != item)
                ele.classList.remove('active-menu-item')
        })
    }
})

// for menu__item localStorge
const url = location.href
const currentPath = window.location.pathname + window.location.search;
if (currentPath != '/search/results?hotProduct=true'
    && currentPath != '/search/results?discount=true'
    && currentPath != '/about-us') {
    if (activeMenuItem) {
        let activeItem = document.querySelector(`.${activeMenuItem.replaceAll(' ', '.')}`)
        if (activeItem) activeItem.classList.remove('active-menu-item')
    }
}

// Mobile hamburger menu drawer
(function () {
    const toggleBtn = document.getElementById('mobileMenuToggle')
    const drawer = document.getElementById('mobileMenuDrawer')
    const closeBtn = document.getElementById('mobileMenuClose')
    const backdrop = document.getElementById('mobileMenuBackdrop')
    if (!toggleBtn || !drawer) return

    function openDrawer() {
        drawer.hidden = false
        toggleBtn.setAttribute('aria-expanded', 'true')
        document.body.style.overflow = 'hidden'
    }

    function closeDrawer() {
        drawer.hidden = true
        toggleBtn.setAttribute('aria-expanded', 'false')
        document.body.style.overflow = ''
    }

    toggleBtn.addEventListener('click', () => {
        if (drawer.hidden) openDrawer()
        else closeDrawer()
    })
    if (closeBtn) closeBtn.addEventListener('click', closeDrawer)
    if (backdrop) backdrop.addEventListener('click', closeDrawer)
})()