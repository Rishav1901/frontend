import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '../store';
import { Link } from 'react-router-dom';
import api from '../services/api';

interface NotificationItem {
  id: number;
  senderId: number;
  receiverId: number;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

interface UserProfile {
  userId: number;
  username: string;
  fullName: string;
  profilePicture?: string;
}

const Notifications: React.FC = () => {
  const { user } = useSelector((state: RootState) => state.auth);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [userCache, setUserCache] = useState<Record<number, UserProfile>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchNotifications = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const res = await api.get(`/notifications/${user.userId}`);
      setNotifications(res.data);
      setError(null);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to fetch notifications');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [user]);

  useEffect(() => {
    const fetchSenderDetails = async () => {
      const uniqueSenderIds = Array.from(
        new Set(
          notifications
            .map((n) => n.senderId)
            .filter((id) => id !== user?.userId && !userCache[id])
        )
      );

      if (uniqueSenderIds.length === 0) return;

      const newProfiles: Record<number, UserProfile> = {};
      await Promise.all(
        uniqueSenderIds.map(async (senderId) => {
          try {
            const res = await api.get(`/users/userId/${senderId}`);
            newProfiles[senderId] = res.data;
          } catch (err) {
            console.error(`Failed to fetch user profile for ID ${senderId}`, err);
          }
        })
      );

      if (Object.keys(newProfiles).length > 0) {
        setUserCache((prev) => ({ ...prev, ...newProfiles }));
      }
    };

    if (notifications.length > 0) {
      fetchSenderDetails();
    }
  }, [notifications, userCache, user]);

  const handleMarkAsRead = async (id: number) => {
    try {
      await api.put(`/notifications/read/${id}`);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
    } catch (err) {
      console.error('Failed to mark notification as read', err);
    }
  };

  const handleDeleteNotification = async (id: number) => {
    try {
      await api.delete(`/notifications/${id}`);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      console.error('Failed to delete notification', err);
    }
  };

  const handleMarkAllAsRead = async () => {
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;
    try {
      await Promise.all(unread.map((n) => api.put(`/notifications/read/${n.id}`)));
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (err) {
      console.error('Failed to mark all as read', err);
    }
  };

  const formatTime = (timeString: string) => {
    try {
      const date = new Date(timeString);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.max(1, Math.floor(diffMs / 60000));
      if (diffMins < 60) return `${diffMins}m ago`;
      const diffHrs = Math.floor(diffMins / 60);
      if (diffHrs < 24) return `${diffHrs}h ago`;
      const diffDays = Math.floor(diffHrs / 24);
      return `${diffDays}d ago`;
    } catch (e) {
      return '';
    }
  };

  return (
    <div className="container mt-4" style={{ maxWidth: '600px' }}>
      <div className="ig-card p-4">
        <div className="d-flex justify-content-between align-items-center mb-4">
          <h4 className="fw-bold mb-0">Notifications</h4>
          {notifications.some((n) => !n.isRead) && (
            <button
              className="btn btn-link text-primary text-decoration-none fw-bold small p-0 border-0 bg-transparent"
              onClick={handleMarkAllAsRead}
              style={{ fontSize: '0.82rem' }}
            >
              Mark all as read
            </button>
          )}
        </div>

        {error && <div className="alert alert-danger">{error}</div>}

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status" />
          </div>
        ) : notifications.length === 0 ? (
          <div className="text-center py-5">
            <i className="bi bi-bell fs-1 text-gradient mb-3 d-block"></i>
            <h5 className="fw-bold mb-1">No notifications yet</h5>
            <p className="text-muted small mb-0">When people follow you, or interact with your posts, it will show up here.</p>
          </div>
        ) : (
          <div className="d-flex flex-column gap-2">
            {notifications.map((item) => {
              const sender = userCache[item.senderId];
              return (
                <div
                  key={item.id}
                  className="d-flex align-items-center justify-content-between p-3 rounded-4 transition-all"
                  style={{
                    backgroundColor: !item.isRead ? 'rgba(0,149,246,0.06)' : 'transparent',
                    border: '1px solid ' + (!item.isRead ? 'rgba(0,149,246,0.12)' : 'transparent')
                  }}
                >
                  <div className="d-flex align-items-center gap-3">
                    <div style={{ position: 'relative', width: '42px', height: '42px' }}>
                      <img
                        src={`http://localhost:9003/api/auth/profile-picture/${item.senderId}`}
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(sender ? sender.username : 'User')}&background=random&size=100`;
                        }}
                        alt=""
                        className="rounded-circle object-fit-cover"
                        style={{ width: '42px', height: '42px' }}
                      />
                    </div>

                    <div>
                      <div className="small" style={{ fontSize: '0.86rem' }}>
                        {sender ? (
                          <Link
                            to={`/profile/${sender.username}`}
                            className="fw-bold text-decoration-none me-1.5"
                            style={{ color: 'var(--ig-text)' }}
                          >
                            {sender.username}
                          </Link>
                        ) : (
                          <span className="fw-bold me-1.5">Someone</span>
                        )}
                        <span style={{ color: 'var(--ig-text)' }}>{item.message}</span>
                      </div>
                      <div className="text-muted" style={{ fontSize: '0.72rem', marginTop: '2px' }}>
                        {formatTime(item.createdAt)}
                      </div>
                    </div>
                  </div>

                  <div className="d-flex align-items-center gap-1.5">
                    {!item.isRead && (
                      <button
                        className="btn btn-sm btn-outline-primary border-0 rounded-circle p-1.5"
                        title="Mark as Read"
                        onClick={() => handleMarkAsRead(item.id)}
                      >
                        <i className="bi bi-check-circle-fill fs-5" />
                      </button>
                    )}
                    <button
                      className="btn btn-sm btn-outline-danger border-0 rounded-circle p-1.5"
                      title="Delete"
                      onClick={() => handleDeleteNotification(item.id)}
                    >
                      <i className="bi bi-trash fs-5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Notifications;
