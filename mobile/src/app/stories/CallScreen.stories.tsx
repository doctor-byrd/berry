import React, { useState } from 'react';
import { colors, radius, spacing, typography } from '../lib/design';

export default {
  title: 'Screens/7. Voice & Video Call Screen',
};

type CallMode = 'one-to-one' | 'group' | 'incoming';

interface CallParticipant {
  id: string;
  name: string;
  initials: string;
  isMuted: boolean;
  isSpeaking?: boolean;
  cameraOn?: boolean;
  accentBg: string;
}

const GROUP_PARTICIPANTS: CallParticipant[] = [
  { id: 'p1', name: 'Maya Chen', initials: 'MC', isMuted: false, isSpeaking: true, cameraOn: true, accentBg: colors.brand[700] },
  { id: 'p2', name: 'Alex Kim', initials: 'AK', isMuted: false, cameraOn: false, accentBg: colors.brand[900] },
  { id: 'p3', name: 'Jordan Rivera', initials: 'JR', isMuted: true, cameraOn: false, accentBg: '#374151' },
  { id: 'p4', name: 'You (Taylor)', initials: 'TM', isMuted: false, cameraOn: true, accentBg: colors.brand[500] },
];

const CallScreenView: React.FC<{ initialMode?: CallMode }> = ({
  initialMode = 'one-to-one',
}) => {
  const [mode, setMode] = useState<CallMode>(initialMode);
  const [micMuted, setMicMuted] = useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [callEnded, setCallEnded] = useState(false);

  if (callEnded) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          width: 390,
          height: 760,
          backgroundColor: '#111827',
          borderRadius: 32,
          padding: 24,
          gap: 14,
        }}
      >
        <span style={{ fontSize: 20, fontWeight: '700', color: colors.text.inverse }}>
          Call Ended
        </span>
        <span style={{ fontSize: 13, color: colors.text.muted }}>Duration 04:18</span>
        <button
          type="button"
          onClick={() => {
            setCallEnded(false);
            setMode(initialMode);
          }}
          style={{
            marginTop: 8,
            height: 42,
            paddingLeft: 20,
            paddingRight: 20,
            borderRadius: radius.full,
            border: 'none',
            backgroundColor: colors.brand[700],
            color: colors.text.inverse,
            fontSize: 14,
            fontWeight: '600',
            cursor: 'pointer',
          }}
        >
          Rejoin Call
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        width: 390,
        height: 760,
        backgroundColor: '#111827',
        borderRadius: 32,
        overflow: 'hidden',
        boxShadow: '0 12px 32px rgba(17, 24, 39, 0.18)',
      }}
    >
      {/* Top Status & Minimize Bar */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: spacing.headerHeight,
          paddingLeft: spacing.screenX,
          paddingRight: spacing.screenX,
          zIndex: 2,
        }}
      >
        <button
          type="button"
          onClick={() => setMode(mode === 'one-to-one' ? 'group' : 'one-to-one')}
          style={{
            height: 28,
            paddingLeft: 10,
            paddingRight: 10,
            borderRadius: radius.full,
            border: '1px solid rgba(255,255,255,0.16)',
            backgroundColor: 'rgba(255,255,255,0.08)',
            color: colors.text.inverse,
            fontSize: 11,
            fontWeight: '600',
            cursor: 'pointer',
          }}
        >
          {mode === 'group' ? 'Group (4)' : 'Switch to Group'}
        </button>

        {/* Encrypted Call Timer Pill */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingLeft: 10,
            paddingRight: 10,
            height: 26,
            borderRadius: radius.full,
            backgroundColor: 'rgba(86, 5, 145, 0.55)',
            border: `1px solid ${colors.brand[500]}`,
          }}
        >
          <div
            style={{
              width: 6,
              height: 6,
              borderRadius: radius.full,
              backgroundColor: colors.status.success,
            }}
          />
          <span style={{ fontSize: 11, fontWeight: '600', color: colors.text.inverse }}>
            {mode === 'incoming' ? 'Incoming Video Call' : '04:18 • E2EE'}
          </span>
        </div>

        <div style={{ width: 64 }} />
      </div>
      {/* Center Stage */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: spacing.screenX,
          position: 'relative',
        }}
      >
        {mode === 'group' ? (
          /* 2x2 Group Call Grid */
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: 10,
              width: '100%',
              height: '100%',
              alignContent: 'center',
            }}
          >
            {GROUP_PARTICIPANTS.map((person) => (
              <div
                key={person.id}
                style={{
                  position: 'relative',
                  width: '48%',
                  height: 230,
                  borderRadius: radius['2xl'],
                  backgroundColor: '#1F2937',
                  border: person.isSpeaking
                    ? `2px solid ${colors.brand[300]}`
                    : '1px solid rgba(255,255,255,0.1)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 10,
                }}
              >
                <div
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: radius.full,
                    backgroundColor: person.accentBg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <span style={{ fontSize: 20, fontWeight: '700', color: colors.text.inverse }}>
                    {person.initials}
                  </span>
                </div>

                {/* Participant Name Pill */}
                <div
                  style={{
                    position: 'absolute',
                    bottom: 10,
                    left: 10,
                    paddingLeft: 8,
                    paddingRight: 8,
                    paddingTop: 3,
                    paddingBottom: 3,
                    borderRadius: radius.full,
                    backgroundColor: 'rgba(17, 24, 39, 0.72)',
                    display: 'flex',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <span style={{ fontSize: 11, fontWeight: '600', color: colors.text.inverse }}>
                    {person.name}
                  </span>
                  {person.isMuted && (
                    <span style={{ fontSize: 10, color: colors.status.danger }}>• Muted</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* 1:1 Active or Incoming Call Stage */
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 14,
            }}
          >
            <div
              style={{
                width: 116,
                height: 116,
                borderRadius: radius.full,
                backgroundColor: colors.brand[700],
                border: `4px solid ${colors.brand[300]}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 0 36px rgba(147, 51, 234, 0.45)',
              }}
            >
              <span style={{ fontSize: 36, fontWeight: '700', color: colors.text.inverse }}>MC</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <span style={{ fontSize: 24, fontWeight: '700', color: colors.text.inverse }}>
                Maya Chen
              </span>
              <span style={{ fontSize: 14, color: colors.brand[100] }}>
                {mode === 'incoming' ? 'Ringing...' : 'HD Voice & Video Connected'}
              </span>
            </div>
          </div>
        )}

        {/* Self-View Floating PiP Preview (Active 1:1 Mode) */}
        {mode === 'one-to-one' && (
          <div
            style={{
              position: 'absolute',
              bottom: 16,
              right: 16,
              width: 92,
              height: 128,
              borderRadius: radius.xl,
              backgroundColor: '#1F2937',
              border: `1.5px solid ${colors.brand[300]}`,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
            }}
          >
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: radius.full,
                backgroundColor: colors.brand[500],
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span style={{ fontSize: 12, fontWeight: '700', color: colors.text.inverse }}>TM</span>
            </div>
            <span style={{ fontSize: 10, color: colors.text.muted }}>
              {cameraEnabled ? 'You' : 'Cam Off'}
            </span>
          </div>
        )}
      </div>
      {/* Bottom Control Dock */}
      {mode === 'incoming' ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            justifyContent: 'space-around',
            alignItems: 'center',
            paddingTop: 20,
            paddingBottom: 36,
            paddingLeft: 24,
            paddingRight: 24,
          }}
        >
          <button
            type="button"
            onClick={() => setCallEnded(true)}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 8,
              background: 'none',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: radius.full,
                backgroundColor: colors.status.danger,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span style={{ fontSize: 22, fontWeight: '700', color: colors.text.inverse }}>✕</span>
            </div>
            <span style={{ fontSize: 12, fontWeight: '600', color: colors.text.inverse }}>Decline</span>
          </button>

          <button
            type="button"
            onClick={() => setMode('one-to-one')}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 8,
              background: 'none',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: radius.full,
                backgroundColor: colors.status.success,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span style={{ fontSize: 22, fontWeight: '700', color: colors.text.inverse }}>✓</span>
            </div>
            <span style={{ fontSize: 12, fontWeight: '600', color: colors.text.inverse }}>Accept</span>
          </button>
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginLeft: 16,
            marginRight: 16,
            marginBottom: 24,
            paddingTop: 14,
            paddingBottom: 14,
            paddingLeft: 18,
            paddingRight: 18,
            borderRadius: radius['2xl'],
            backgroundColor: 'rgba(31, 41, 55, 0.92)',
            border: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          {/* Mute Toggle */}
          <button
            type="button"
            onClick={() => setMicMuted((prev) => !prev)}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 4,
              background: 'none',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: radius.full,
                backgroundColor: micMuted ? colors.text.inverse : 'rgba(255,255,255,0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span
                style={{
                  fontSize: 12,
                  fontWeight: '700',
                  color: micMuted ? colors.text.primary : colors.text.inverse,
                }}
              >
                {micMuted ? 'OFF' : 'MIC'}
              </span>
            </div>
            <span style={{ fontSize: 10, color: colors.text.muted }}>
              {micMuted ? 'Unmute' : 'Mute'}
            </span>
          </button>

          {/* Camera Toggle */}
          <button
            type="button"
            onClick={() => setCameraEnabled((prev) => !prev)}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 4,
              background: 'none',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: radius.full,
                backgroundColor: !cameraEnabled ? colors.text.inverse : 'rgba(255,255,255,0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span
                style={{
                  fontSize: 12,
                  fontWeight: '700',
                  color: !cameraEnabled ? colors.text.primary : colors.text.inverse,
                }}
              >
                CAM
              </span>
            </div>
            <span style={{ fontSize: 10, color: colors.text.muted }}>Video</span>
          </button>

          {/* Speaker Toggle */}
          <button
            type="button"
            onClick={() => setSpeakerOn((prev) => !prev)}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 4,
              background: 'none',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: radius.full,
                backgroundColor: speakerOn ? colors.brand[700] : 'rgba(255,255,255,0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span style={{ fontSize: 12, fontWeight: '700', color: colors.text.inverse }}>
                SPK
              </span>
            </div>
            <span style={{ fontSize: 10, color: colors.text.muted }}>Speaker</span>
          </button>

          {/* End Call */}
          <button
            type="button"
            onClick={() => setCallEnded(true)}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 4,
              background: 'none',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            <div
              style={{
                width: 52,
                height: 46,
                borderRadius: radius.full,
                backgroundColor: colors.status.danger,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span style={{ fontSize: 14, fontWeight: '700', color: colors.text.inverse }}>
                END
              </span>
            </div>
            <span style={{ fontSize: 10, color: colors.text.muted }}>Leave</span>
          </button>
        </div>
      )}
    </div>
  );
};

export const ActiveOneToOneCall = {
  render: () => <CallScreenView initialMode="one-to-one" />,
};

export const GroupVideoCall = {
  render: () => <CallScreenView initialMode="group" />,
};

export const IncomingCallRing = {
  render: () => <CallScreenView initialMode="incoming" />,
};
