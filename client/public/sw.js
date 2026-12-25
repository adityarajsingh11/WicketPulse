/* WicketPulse Service Worker — Background Web Push Wicket Notifications */

self.addEventListener('push', (event) => {
  if (!event.data) {
    return;
  }

  let data;
  try {
    data = event.data.json();
  } catch {
    data = {
      title: 'WICKET!',
      body: event.data.text(),
      url: '/matches/demo'
    };
  }

  const title = data.title || 'WICKET!';
  const options = {
    body: data.body || 'A wicket just fell on WicketPulse.',
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    tag: data.eventId || `wicket-${Date.now()}`,
    renotify: false,
    data: {
      url: data.url || (data.matchId ? `/matches/${data.matchId}` : '/matches')
    }
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/matches';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client && client.url.includes(self.location.origin)) {
          if ('navigate' in client) {
            client.navigate(targetUrl);
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
