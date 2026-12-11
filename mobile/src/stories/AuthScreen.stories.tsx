import React, { useState } from 'react';
import { colors, radius, spacing, typography } from '../lib/design';

export default {
  title: 'Screens/8. Auth & Onboarding Screen',
};

type AuthStep = 'welcome' | 'verify' | 'profile-setup';

const AuthScreenView: React.FC<{ initialStep?: AuthStep }> = ({
  initialStep = 'welcome',
}) => {
  const [step, setStep] = useState<AuthStep>(initialStep);
  const [identifier, setIdentifier] = useState('');
  const [otpCode, setOtpCode] = useState('482910');
  const [displayName, setDisplayName] = useState('Taylor Morgan');
  const [handle, setHandle] = useState('tmorgan');
  const [completedBanner, setCompletedBanner] = useState<string | null>(null);
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: 390,
        height: 760,
        backgroundColor: colors.surface.primary,
        border: `1px solid ${colors.border.hairline}`,
        borderRadius: 32,
        overflow: 'hidden',
        boxShadow: '0 12px 32px rgba(17, 24, 39, 0.08)',
      }}
    >
      {/* Top Step Bar */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: spacing.headerHeight,
          paddingLeft: spacing.screenX,
          paddingRight: spacing.screenX,
        }}
      >
        {step !== 'welcome' ? (
          <button
            type="button"
            onClick={() => setStep(step === 'profile-setup' ? 'verify' : 'welcome')}
            style={{
              background: 'none',
              border: 'none',
              color: colors.text.primary,
              fontSize: 14,
              fontWeight: '600',
              cursor: 'pointer',
              padding: 4,
            }}
          >
            ← Back
          </button>
        ) : (
          <div />
        )}

        {/* Step Indicator Dots */}
        <div style={{ display: 'flex', flexDirection: 'row', gap: 6 }}>
          {(['welcome', 'verify', 'profile-setup'] as AuthStep[]).map((s) => (
            <div
              key={s}
              style={{
                width: step === s ? 18 : 6,
                height: 6,
                borderRadius: radius.full,
                backgroundColor: step === s ? colors.brand[700] : colors.surface.tertiary,
                transition: 'all 150ms ease',
              }}
            />
          ))}
        </div>

        <div style={{ width: 48 }} />
      </div>

      {/* Main Content Area */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          padding: 24,
          justifyContent: 'space-between',
        }}
      >
        {step === 'welcome' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24, marginTop: 12 }}>
            {/* Brand Emblem & Headline */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: radius['2xl'],
                  backgroundColor: colors.brand[700],
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={colors.text.inverse} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                </svg>
              </div>

              <span style={{ ...typography.screenTitle, fontSize: 26, lineHeight: '32px' }}>
                Connect, chat, and explore mini apps
              </span>
              <span style={typography.preview}>
                Sign in with your identity account or phone/email to sync chats, wallet passes, and services.
              </span>
            </div>

            {/* Primary OIDC / SSO Sign-In Button */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <button
                type="button"
                onClick={() => setStep('profile-setup')}
                style={{
                  height: 50,
                  borderRadius: radius.lg,
                  border: 'none',
                  backgroundColor: colors.brand[700],
                  color: colors.text.inverse,
                  fontSize: 15,
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                Continue with Single Sign-On (OIDC)
              </button>

              {/* Divider */}
              <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4, marginBottom: 4 }}>
                <div style={{ flex: 1, height: 1, backgroundColor: colors.border.hairline }} />
                <span style={typography.caption}>OR USE EMAIL / PHONE</span>
                <div style={{ flex: 1, height: 1, backgroundColor: colors.border.hairline }} />
              </div>

              {/* Email / Phone Input */}
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="name@example.com or +1 (555) 019-2834"
                style={{
                  height: 48,
                  paddingLeft: 14,
                  paddingRight: 14,
                  borderRadius: radius.lg,
                  border: `1px solid ${colors.border.hairline}`,
                  backgroundColor: colors.surface.secondary,
                  fontSize: 14,
                  color: colors.text.primary,
                  outline: 'none',
                }}
              />

              <button
                type="button"
                onClick={() => setStep('verify')}
                style={{
                  height: 48,
                  borderRadius: radius.lg,
                  border: 'none',
                  backgroundColor: colors.brand[50],
                  color: colors.brand[900],
                  fontSize: 15,
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                Send Verification Code
              </button>
            </div>
          </div>
        )}

        {step === 'verify' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginTop: 12 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ ...typography.screenTitle, fontSize: 24 }}>Enter 6-digit code</span>
              <span style={typography.preview}>
                We sent a verification code to{' '}
                <strong style={{ color: colors.text.primary }}>
                  {identifier.trim() || 'taylor@example.com'}
                </strong>
              </span>
            </div>

            <input
              type="text"
              maxLength={6}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              style={{
                height: 54,
                textAlign: 'center',
                letterSpacing: 10,
                fontSize: 22,
                fontWeight: '700',
                color: colors.brand[900],
                backgroundColor: colors.brand[50],
                border: `1.5px solid ${colors.brand[500]}`,
                borderRadius: radius.lg,
                outline: 'none',
              }}
            />

            <button
              type="button"
              onClick={() => setStep('profile-setup')}
              style={{
                height: 48,
                borderRadius: radius.lg,
                border: 'none',
                backgroundColor: colors.brand[700],
                color: colors.text.inverse,
                fontSize: 15,
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              Verify & Continue
            </button>

            <button
              type="button"
              onClick={() => setCompletedBanner('Resent verification code')}
              style={{
                background: 'none',
                border: 'none',
                color: colors.brand[700],
                fontSize: 13,
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              Resend Code
            </button>
          </div>
        )}

        {step === 'profile-setup' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginTop: 8 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ ...typography.screenTitle, fontSize: 24 }}>Set up your profile</span>
              <span style={typography.preview}>
                Choose how friends and Mini Apps see you across the platform.
              </span>
            </div>

            {/* Avatar Picker */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
              <div
                style={{
                  width: 80,
                  height: 80,
                  borderRadius: radius.full,
                  backgroundColor: colors.brand[700],
                  border: `4px solid ${colors.brand[50]}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <span style={{ fontSize: 26, fontWeight: '700', color: colors.text.inverse }}>
                  {displayName.slice(0, 2).toUpperCase() || 'TM'}
                </span>
              </div>
              <span style={{ fontSize: 12, fontWeight: '600', color: colors.brand[700], cursor: 'pointer' }}>
                Upload Photo
              </span>
            </div>

            {/* Display Name & Handle Inputs */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={{ ...typography.caption, fontWeight: '600' }}>DISPLAY NAME</span>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  style={{
                    height: 46,
                    paddingLeft: 14,
                    paddingRight: 14,
                    borderRadius: radius.lg,
                    border: `1px solid ${colors.border.hairline}`,
                    backgroundColor: colors.surface.secondary,
                    fontSize: 14,
                    color: colors.text.primary,
                    outline: 'none',
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={{ ...typography.caption, fontWeight: '600' }}>UNIQUE HANDLE</span>
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'row',
                    alignItems: 'center',
                    height: 46,
                    paddingLeft: 14,
                    paddingRight: 14,
                    borderRadius: radius.lg,
                    border: `1px solid ${colors.border.hairline}`,
                    backgroundColor: colors.surface.secondary,
                  }}
                >
                  <span style={{ fontSize: 14, fontWeight: '600', color: colors.text.muted }}>@</span>
                  <input
                    type="text"
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    style={{
                      flex: 1,
                      border: 'none',
                      outline: 'none',
                      backgroundColor: 'transparent',
                      fontSize: 14,
                      color: colors.text.primary,
                      marginLeft: 2,
                    }}
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setCompletedBanner(`Onboarding complete for @${handle}!`)}
              style={{
                height: 50,
                borderRadius: radius.lg,
                border: 'none',
                backgroundColor: colors.brand[700],
                color: colors.text.inverse,
                fontSize: 15,
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              Finish & Enter App
            </button>
          </div>
        )}

        {/* Bottom Status Toast & Legal Footer */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {completedBanner && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingLeft: 14,
                paddingRight: 14,
                paddingTop: 10,
                paddingBottom: 10,
                borderRadius: radius.lg,
                backgroundColor: colors.brand[900],
              }}
            >
              <span style={{ fontSize: 12, fontWeight: '600', color: colors.text.inverse }}>
                {completedBanner}
              </span>
              <button
                type="button"
                onClick={() => setCompletedBanner(null)}
                style={{
                  border: 'none',
                  background: 'none',
                  color: colors.brand[100],
                  fontSize: 11,
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                OK
              </button>
            </div>
          )}

          <span style={{ ...typography.caption, textAlign: 'center', lineHeight: '16px' }}>
            By continuing, you agree to our Terms of Service and Privacy Policy.
          </span>
        </div>
      </div>
    </div>
  );
};

export const WelcomeSignIn = {
  render: () => <AuthScreenView initialStep="welcome" />,
};

export const VerificationCodeStep = {
  render: () => <AuthScreenView initialStep="verify" />,
};

export const ProfileSetupStep = {
  render: () => <AuthScreenView initialStep="profile-setup" />,
};

