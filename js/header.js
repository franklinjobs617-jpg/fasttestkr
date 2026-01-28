document.addEventListener('DOMContentLoaded', () => {
    // Mobile Menu Logic
    const mobileMenuButton = document.getElementById("mobile-menu-button");
    const mobileMenu = document.getElementById("mobile-menu");

    if (mobileMenuButton && mobileMenu) {
        mobileMenuButton.addEventListener("click", () => {
            const isOpen = mobileMenu.classList.contains("open");
            if (isOpen) {
                mobileMenu.classList.remove("open");
                mobileMenuButton.setAttribute('aria-expanded', 'false');
            } else {
                mobileMenu.classList.add("open");
                mobileMenuButton.setAttribute('aria-expanded', 'true');
            }
        });

        // Close menu when clicking links
        const mobileMenuLinks = mobileMenu.querySelectorAll("a");
        mobileMenuLinks.forEach((link) => {
            link.addEventListener("click", () => {
                mobileMenu.classList.remove("open");
                mobileMenuButton.setAttribute('aria-expanded', 'false');
            });
        });
    }

    // Active Link Highlighting
    const currentPath = window.location.pathname.split('/').pop() || 'index.html';
    const navLinks = document.querySelectorAll('.nav-link');

    navLinks.forEach(link => {
        const linkHref = link.getAttribute('href');
        if (!linkHref) return;

        const linkPath = linkHref.split('/').pop();

        // Check if it's the current page
        const isHome = (currentPath === 'index.html' || currentPath === '') && (linkPath === 'index.html' || linkPath === '');
        const isCurrentPage = linkPath === currentPath || isHome;

        if (isCurrentPage) {
            if (link.classList.contains('block')) { // Mobile link
                link.classList.add('text-blue-600', 'bg-blue-50', 'font-semibold');
                link.classList.remove('text-slate-600', 'font-medium');
            } else { // Desktop link
                link.classList.add('text-blue-600', 'bg-blue-50', 'font-bold');
                link.classList.remove('text-slate-500', 'font-medium', 'hover:text-slate-900', 'hover:bg-slate-100');
            }
        } else {
            if (link.classList.contains('block')) { // Mobile link
                link.classList.remove('text-blue-600', 'bg-blue-50', 'font-semibold');
                link.classList.add('text-slate-600', 'font-medium');
            } else { // Desktop link
                link.classList.remove('text-blue-600', 'bg-blue-50', 'font-bold');
                link.classList.add('text-slate-500', 'font-medium', 'hover:text-slate-900', 'hover:bg-slate-100');
            }
        }
    });
});
