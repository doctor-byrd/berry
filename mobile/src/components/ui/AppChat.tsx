import React, { useCallback } from 'react';
import { View } from 'react-native';
import {
  Bubble,
  Composer,
  GiftedChat,
  InputToolbar,
  Send,
  Time,
  type AvatarProps,
  type BubbleProps,
  type ComposerProps,
  type IMessage,
  type InputToolbarProps,
  type SendProps,
  type TimeProps,
} from 'react-native-gifted-chat';
import { Ionicons } from '@expo/vector-icons';
import { colors, elevation, radius } from '../../lib/design';
import { Profile } from './Profile';

export type AppChatProps<TMessage extends IMessage = IMessage> =
  React.ComponentProps<typeof GiftedChat<TMessage>> & {
    placeholder?: string;
  };

export function AppChat<TMessage extends IMessage = IMessage>({
  placeholder = 'Message...',
  messagesContainerStyle,
  textInputProps,
  renderBubble,
  renderAvatar,
  renderTime,
  renderInputToolbar,
  renderComposer,
  renderSend,
  ...giftedChatProps
}: AppChatProps<TMessage>) {
  const defaultRenderBubble = useCallback(
    (props: BubbleProps<TMessage>) => (
      <Bubble
        {...props}
        wrapperStyle={{
          left: {
            backgroundColor: colors.surface.primary,
            borderWidth: 1,
            borderColor: colors.border.hairline,
            borderRadius: radius.bubble,
            borderBottomLeftRadius: radius.bubbleTail,
            paddingVertical: 2,
            paddingHorizontal: 2,
            ...elevation.raised,
          },
          right: {
            backgroundColor: colors.brand[700],
            borderRadius: radius.bubble,
            borderBottomRightRadius: radius.bubbleTail,
            paddingVertical: 2,
            paddingHorizontal: 2,
          },
        }}
        textStyle={{
          left: {
            color: colors.text.primary,
            fontSize: 15,
            lineHeight: 21,
          },
          right: {
            color: colors.text.inverse,
            fontSize: 15,
            lineHeight: 21,
          },
        }}
      />
    ),
    []
  );

  const defaultRenderAvatar = useCallback(
    (props: AvatarProps<TMessage>) => {
      const user = props.currentMessage?.user;
      const uri = typeof user?.avatar === 'string' ? user.avatar : undefined;
      return <Profile name={user?.name ?? 'User'} uri={uri} size="sm" />;
    },
    []
  );

  const defaultRenderTime = useCallback(
    (props: TimeProps<TMessage>) => (
      <Time
        {...props}
        timeTextStyle={{
          left: {
            color: colors.text.muted,
            fontSize: 11,
            lineHeight: 14,
          },
          right: {
            color: 'rgba(255, 255, 255, 0.78)',
            fontSize: 11,
            lineHeight: 14,
          },
        }}
      />
    ),
    []
  );

  const defaultRenderInputToolbar = useCallback(
    (props: InputToolbarProps<TMessage>) => (
      <InputToolbar
        {...props}
        containerStyle={{
          backgroundColor: colors.surface.primary,
          borderTopWidth: 1,
          borderTopColor: colors.border.hairline,
          paddingHorizontal: 12,
          paddingVertical: 6,
        }}
        primaryStyle={{ alignItems: 'center' }}
      />
    ),
    []
  );

  const defaultRenderComposer = useCallback(
    (props: ComposerProps) => (
      <Composer
        {...props}
        textInputProps={{
          placeholder,
          placeholderTextColor: colors.text.muted,
          ...props.textInputProps,
          style: [
            {
              backgroundColor: colors.surface.secondary,
              borderRadius: radius.full,
              color: colors.text.primary,
              fontSize: 15,
              lineHeight: 20,
              paddingHorizontal: 16,
              paddingTop: 8,
              paddingBottom: 8,
              marginRight: 8,
            },
            props.textInputProps?.style,
          ],
        }}
      />
    ),
    [placeholder]
  );

  const defaultRenderSend = useCallback(
    (props: SendProps<TMessage>) => (
      <Send
        {...props}
        containerStyle={{
          justifyContent: 'center',
          alignItems: 'center',
          marginBottom: 2,
        }}
      >
        <View className="h-9 w-9 items-center justify-center rounded-full bg-brand-700 active:bg-brand-900">
          <Ionicons name="arrow-up" size={18} color={colors.text.inverse} />
        </View>
      </Send>
    ),
    []
  );

  return (
    <GiftedChat<TMessage>
      messagesContainerStyle={[
        { backgroundColor: colors.surface.secondary },
        messagesContainerStyle,
      ]}
      textInputProps={{
        placeholder,
        placeholderTextColor: colors.text.muted,
        ...textInputProps,
      }}
      renderBubble={renderBubble ?? defaultRenderBubble}
      renderAvatar={renderAvatar ?? defaultRenderAvatar}
      renderTime={renderTime ?? defaultRenderTime}
      renderInputToolbar={renderInputToolbar ?? defaultRenderInputToolbar}
      renderComposer={renderComposer ?? defaultRenderComposer}
      renderSend={renderSend ?? defaultRenderSend}
      {...giftedChatProps}
    />
  );
}
