export default function Navbar({ activeCount, loggedIn }) {
    return (
        <nav className="navbar">
            <div className="navbar-container">
                <div className="navbar-logo">📟 IoT Monitor</div>
                <ul className="navbar-links">
                    <li><a href="#status">מצב נוכחי</a></li>
                    <li><a href="#chart">גרף</a></li>
                    <li>
                        <a href="#alerts">
                            התראות
                            {activeCount > 0 && <span className="badge" aria-label={`${activeCount} התראות פעילות`}>{activeCount}</span>}
                        </a>
                    </li>
                    <li><a href="#settings">{loggedIn ? 'הגדרות' : 'התחברות'}</a></li>
                </ul>
            </div>
        </nav>
    );
}
