export async function setupNav() {
  try {
    const res = await fetch('/api/auth/me');
    if (!res.ok) {
      const userNameEl = document.getElementById('userName');
      if (userNameEl) userNameEl.textContent = '';
      return null;
    }
    const data = await res.json();
    const user = data.user;
    if (!user) {
      const userNameEl = document.getElementById('userName');
      if (userNameEl) userNameEl.textContent = '';
      return null;
    }

    const userNameEl = document.getElementById('userName');
    if (userNameEl) {
      userNameEl.textContent = user.name || user.email;
    }

    if (user.role === 'admin') {
      const adminLink = document.getElementById('adminLink');
      if (adminLink) {
        adminLink.style.display = '';
      }
    }

    try {
      const clubsRes = await fetch('/api/me/clubs');
      if (clubsRes.ok) {
        const clubsData = await clubsRes.json();
        if (clubsData.clubs && clubsData.clubs.length > 0) {
          const newEventLink = document.getElementById('newEventLink');
          if (newEventLink) {
            newEventLink.style.display = '';
          }
        }
      }
    } catch (err) {
      console.error('Failed to load clubs for navigation:', err);
    }

    return user;
  } catch (err) {
    console.error('Failed to setup navigation:', err);
    const userNameEl = document.getElementById('userName');
    if (userNameEl) userNameEl.textContent = '';
    return null;
  }
}
