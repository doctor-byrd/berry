import React, { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { cn } from './cn';

export type ProfileSize = 'xs' | 'sm' | 'md' | 'lg';

export interface ProfileMember {
  name: string;
  uri?: string | null;
}

export interface ProfileProps {
  name: string;
  uri?: string | null;
  size?: ProfileSize;
  online?: boolean;
  /** Optional custom verified badge node rendered at bottom-right when online is false */
  verifiedBadge?: React.ReactNode;
  /** Pass 2–4 members to render a group chat collage avatar */
  groupMembers?: ProfileMember[];
  className?: string;
}

const SIZE_CONFIG: Record<
  ProfileSize,
  {
    container: string;
    text: string;
    dot: string;
    miniText: string;
  }
> = {
  xs: {
    container: 'w-6 h-6',
    text: 'text-[10px] font-bold',
    dot: '', // Spec: Do not display online presence dots on XSmall (24px) avatars
    miniText: 'text-[7px] font-bold',
  },
  sm: {
    container: 'w-9 h-9',
    text: 'text-[13px] font-semibold',
    dot: 'w-2.5 h-2.5 border-[1.5px]',
    miniText: 'text-[9px] font-bold',
  },
  md: {
    container: 'w-12 h-12',
    text: 'text-[16px] font-semibold',
    dot: 'w-3 h-3 border-2',
    miniText: 'text-[10px] font-bold',
  },
  lg: {
    container: 'w-[72px] h-[72px]',
    text: 'text-[22px] font-bold',
    dot: 'w-4 h-4 border-2',
    miniText: 'text-[12px] font-bold',
  },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function AvatarCell({
  name,
  uri,
  textClassName,
}: {
  name: string;
  uri?: string | null;
  textClassName: string;
}) {
  const [failed, setFailed] = useState(false);

  if (uri && !failed) {
    return (
      <Image
        source={{ uri }}
        accessibilityLabel={name}
        onError={() => setFailed(true)}
        className="w-full h-full"
        resizeMode="cover"
      />
    );
  }

  return (
    <View className="w-full h-full items-center justify-center bg-brand-50">
      <Text numberOfLines={1} className={cn('text-brand-700', textClassName)}>
        {getInitials(name)}
      </Text>
    </View>
  );
}

export function Profile({
  name,
  uri,
  size = 'md',
  online = false,
  verifiedBadge,
  groupMembers,
  className,
}: ProfileProps) {
  const config = SIZE_CONFIG[size];
  const isGroup = Array.isArray(groupMembers) && groupMembers.length > 1;
  const visibleMembers = isGroup ? groupMembers.slice(0, 4) : [];

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={name}
      className={cn('relative shrink-0', config.container, className)}
    >
      <View className="w-full h-full rounded-full overflow-hidden border border-border-hairline bg-brand-50">
        {isGroup ? (
          <View className="w-full h-full flex-row flex-wrap">
            {visibleMembers.map((member, index) => {
              const isTwo = visibleMembers.length === 2;
              const isThreeFirst = visibleMembers.length === 3 && index === 0;
              return (
                <View
                  key={`${member.name}-${index}`}
                  className={cn(
                    'border-[0.5px] border-surface-primary overflow-hidden',
                    isTwo
                      ? 'w-1/2 h-full'
                      : isThreeFirst
                        ? 'w-1/2 h-full'
                        : 'w-1/2 h-1/2'
                  )}
                >
                  <AvatarCell
                    name={member.name}
                    uri={member.uri}
                    textClassName={config.miniText}
                  />
                </View>
              );
            })}
          </View>
        ) : (
          <AvatarCell name={name} uri={uri} textClassName={config.text} />
        )}
      </View>

      {online && size !== 'xs' ? (
        <View
          className={cn(
            'absolute bottom-0 right-0 rounded-full bg-status-success border-surface-primary',
            config.dot
          )}
        />
      ) : verifiedBadge && size !== 'xs' ? (
        <View className="absolute -bottom-0.5 -right-0.5">{verifiedBadge}</View>
      ) : null}
    </View>
  );
}
