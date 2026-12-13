import React, { useState, useEffect } from 'react';
import { adminApi } from '../../services/api';
import { Send, Plus } from 'lucide-react';

export const AnnouncementsTab: React.FC = () => {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [targetAudience, setTargetAudience] = useState('all');
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminApi.getAnnouncements();
      setItems(res.announcements || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load announcements.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await adminApi.createAnnouncement({ title, body, targetAudience });
      setTitle('');
      setBody('');
      load();
    } catch (err: any) {
      setError(err.message || 'Failed to create draft announcement.');
    }
  };

  const handlePublish = async (id: string) => {
    setError(null);
    try {
      await adminApi.publishAnnouncement(id);
      load();
    } catch (err: any) {
      setError(err.message || 'Failed to publish announcement.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-[#18232B]">Announcements & notifications</h1>
        <p className="text-[13px] text-[#667085]">
          Draft and publish operational notifications to riders and drivers with delivery tracking
        </p>
      </div>

      {error && (
        <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-md text-xs text-[#991B1B]">
          {error}
        </div>
      )}

      <form onSubmit={handleCreate} className="bg-white border border-[#DDE1E5] rounded-lg p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#18232B] mb-1">Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Scheduled maintenance window"
              className="w-full h-9 px-3 text-[13px] border border-[#DDE1E5] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#18232B] mb-1">Target audience</label>
            <select
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              className="w-full h-9 px-3 text-[13px] border border-[#DDE1E5] rounded-md bg-white"
            >
              <option value="all">All active users</option>
              <option value="drivers">Verified drivers</option>
              <option value="passengers">Passengers</option>
            </select>
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#18232B] mb-1">Message</label>
          <textarea
            rows={3}
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write the operational notification message..."
            className="w-full p-2.5 text-[13px] border border-[#DDE1E5] rounded-md"
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="h-9 px-4 bg-[#124D40] text-white text-xs font-medium rounded-md inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Save draft
          </button>
        </div>
      </form>

      <div className="bg-white border border-[#DDE1E5] rounded-lg divide-y divide-[#EDEFF2]">
        {loading ? (
          <div className="p-6 text-center text-xs text-[#667085]">Loading announcements...</div>
        ) : items.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#667085]">No announcements created yet.</div>
        ) : (
          items.map((a) => (
            <div key={a._id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-semibold text-[#18232B]">{a.title}</span>
                  <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-[#F7F8FA] border border-[#DDE1E5] capitalize">
                    {a.status}
                  </span>
                  <span className="text-[11px] text-[#667085]">Target: {a.targetAudience}</span>
                </div>
                <p className="text-xs text-[#667085] mt-1">{a.body}</p>
                {a.status === 'published' && a.deliveryStats && (
                  <p className="text-[11px] text-[#124D40] mt-1">
                    Delivered in-app: {a.deliveryStats.inAppCreatedCount} / {a.deliveryStats.intendedCount} · Push sent: {a.deliveryStats.pushSentCount}
                  </p>
                )}
              </div>
              {a.status === 'draft' && (
                <button
                  onClick={() => handlePublish(a._id)}
                  className="h-8 px-3 bg-[#124D40] text-white text-xs font-medium rounded-md inline-flex items-center gap-1.5 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  Publish
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
