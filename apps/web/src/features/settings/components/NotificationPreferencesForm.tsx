import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../../components/ui/Card';
import { Switch } from '../../../components/ui/Switch';
import {
  type NotificationPreferencesData,
  fetchNotificationPreferences,
  updateNotificationPreferences,
} from '../../../services/settings-api';
import { Bell, Check, Loader2 } from 'lucide-react';

export const NotificationPreferencesForm: React.FC = () => {
  const [preferences, setPreferences] = useState<NotificationPreferencesData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const data = await fetchNotificationPreferences();
        setPreferences(data);
      } catch (err) {
        console.error('Failed to load notification preferences:', err);
      } finally {
        setIsLoading(false);
      }
    }
    load();
  }, []);

  const handleToggle = (key: keyof NotificationPreferencesData, value: boolean) =>
    savePatch({ [key]: value });

  const savePatch = async (patch: Partial<NotificationPreferencesData>) => {
    if (!preferences) return;

    const next = { ...preferences, ...patch };
    setPreferences(next);
    setIsSaving(true);
    setSaveSuccess(false);

    try {
      await updateNotificationPreferences(patch);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch (err) {
      console.error('Failed to update preference:', err);
      // Revert on error
      setPreferences(preferences);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 flex items-center justify-center text-[var(--muted-text)] text-sm">
          <Loader2 className="w-5 h-5 animate-spin mr-2" />
          Loading notification preferences...
        </CardContent>
      </Card>
    );
  }

  if (!preferences) return null;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <CardTitle>Notification Preferences</CardTitle>
              <CardDescription>Choose how you hear about portal activity: in the portal, by email, or as browser alerts</CardDescription>
            </div>
          </div>

          {isSaving ? (
            <span className="text-xs text-[var(--muted-text)] flex items-center gap-1">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving...
            </span>
          ) : saveSuccess ? (
            <span className="text-xs text-[var(--success-text)] flex items-center gap-1">
              <Check className="w-3.5 h-3.5" /> Saved
            </span>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="space-y-6 text-left">
        {/* In-App Center */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--muted-text)] border-b border-[var(--border)] pb-1.5">
            In the portal
          </h4>

          <Switch
            label="New files and feedback"
            description="Receive alerts when new designs are uploaded or feedback is requested."
            checked={preferences.inAppDeliverables}
            onCheckedChange={(val) => handleToggle('inAppDeliverables', val)}
          />

          <Switch
            label="Messages"
            description="Receive notifications for new messages in conversation channels."
            checked={preferences.inAppMessages}
            onCheckedChange={(val) => handleToggle('inAppMessages', val)}
          />

          <Switch
            label="Invoices and payments"
            description="Receive notices when new invoices are issued or payments confirmed."
            checked={preferences.inAppInvoices}
            onCheckedChange={(val) => handleToggle('inAppInvoices', val)}
          />

          <Switch
            label="Milestones and meetings"
            description="Get notified when milestone statuses change or meetings are scheduled."
            checked={preferences.inAppMilestones}
            onCheckedChange={(val) => handleToggle('inAppMilestones', val)}
          />

          <Switch
            label="Support replies"
            description="Receive notices when Stephen replies to your assistance tickets."
            checked={preferences.inAppSupport}
            onCheckedChange={(val) => handleToggle('inAppSupport', val)}
          />
        </div>

        {/* Email */}
        <div className="space-y-3 pt-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--muted-text)] border-b border-[var(--border)] pb-1.5">
            Email
          </h4>

          <Switch
            label="Send me emails"
            description="Get an email for important updates, so you don't miss anything while you're away from the portal."
            checked={preferences.emailEnabled ?? true}
            onCheckedChange={(val) => handleToggle('emailEnabled', val)}
          />

          {(preferences.emailEnabled ?? true) && (
            <div className="pl-4 border-l-2 border-[var(--border)] space-y-3 pt-1">
              <Switch
                label="New files and feedback"
                description="When a file or link is shared on your project."
                checked={preferences.emailDeliverables ?? true}
                onCheckedChange={(val) => handleToggle('emailDeliverables', val)}
              />
              <Switch
                label="Messages"
                description="When you get a new message."
                checked={preferences.emailMessages ?? true}
                onCheckedChange={(val) => handleToggle('emailMessages', val)}
              />
              <Switch
                label="Invoices and payments"
                description="When an invoice is issued or a payment is confirmed."
                checked={preferences.emailInvoices ?? true}
                onCheckedChange={(val) => handleToggle('emailInvoices', val)}
              />
              <Switch
                label="Milestones and meetings"
                description="When project progress changes or a call is booked."
                checked={(preferences.emailMilestones ?? true) && (preferences.emailMeetings ?? true)}
                onCheckedChange={(val) => savePatch({ emailMilestones: val, emailMeetings: val })}
              />
              <Switch
                label="Support replies"
                description="When Stephen replies to your support request."
                checked={preferences.emailSupport ?? true}
                onCheckedChange={(val) => handleToggle('emailSupport', val)}
              />
            </div>
          )}
        </div>

        {/* Browser Push */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-1.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--muted-text)]">
              Browser alerts
            </h4>
            <span className="text-[0.6875rem] text-[var(--muted-text)]">
              On this device
            </span>
          </div>

          <Switch
            label="Turn on browser alerts"
            description="Show alerts on this browser even when the portal isn't open."
            checked={preferences.pushEnabled}
            onCheckedChange={(val) => handleToggle('pushEnabled', val)}
          />

          {preferences.pushEnabled && (
            <div className="pl-4 border-l-2 border-[var(--border)] space-y-3 pt-1">
              <Switch
                label="Push on Deliverables"
                description="Instant browser alert on file review requests."
                checked={preferences.pushDeliverables}
                onCheckedChange={(val) => handleToggle('pushDeliverables', val)}
              />

              <Switch
                label="Push on Messages"
                description="Instant browser alert for incoming portal messages."
                checked={preferences.pushMessages}
                onCheckedChange={(val) => handleToggle('pushMessages', val)}
              />

              <Switch
                label="Push on Invoices"
                description="Instant browser alert when billing invoices are issued."
                checked={preferences.pushInvoices}
                onCheckedChange={(val) => handleToggle('pushInvoices', val)}
              />

              <Switch
                label="Push on Support Replies"
                description="Instant browser alert when Stephen replies to your ticket."
                checked={preferences.pushSupport}
                onCheckedChange={(val) => handleToggle('pushSupport', val)}
              />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
