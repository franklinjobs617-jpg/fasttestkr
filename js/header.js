document.addEventListener('DOMContentLoaded', () => {
    // Mobile Menu Logic
    const mobileMenuButton = document.getElementById("mobile-menu-button");
    const mobileMenu = document.getElementById("mobile-menu");

    if (mobileMenuButton && mobileMenu) {
        const setOpen = open => {
            mobileMenu.classList.toggle('open', open);
            if (mobileMenu.tagName !== 'NAV') mobileMenu.hidden = !open;
            mobileMenuButton.setAttribute('aria-controls', mobileMenu.id);
            mobileMenuButton.setAttribute('aria-expanded', String(open));
            mobileMenuButton.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
            document.getElementById('icon-menu')?.classList.toggle('hidden', open);
            document.getElementById('icon-close')?.classList.toggle('hidden', !open);
        };
        setOpen(false);
        mobileMenuButton.addEventListener('click', () => {
            const open = !mobileMenu.classList.contains('open');
            setOpen(open);
            if (open) mobileMenu.querySelector('a')?.focus({preventScroll:true});
        });
        mobileMenu.addEventListener('click', event => {
            if (event.target.closest('a')) setOpen(false);
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && mobileMenu.classList.contains('open')) {
                setOpen(false);
                mobileMenuButton.focus();
            }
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
