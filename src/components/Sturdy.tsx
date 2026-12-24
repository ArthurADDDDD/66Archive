'use client'

import { Component, type ReactNode } from 'react'

/**
 * 里面的东西在某个没见过的内核上抛错时，只收起它自己，不连累整页变成白屏。
 * 只包锦上添花的（背景音乐、直播浮层、首页的小游戏），正文出错仍然走 app/error.tsx。
 */
export class Sturdy extends Component<{ children: ReactNode; fallback?: ReactNode }, { broken: boolean }> {
  state = { broken: false }

  static getDerivedStateFromError() {
    return { broken: true }
  }

  render() {
    return this.state.broken ? this.props.fallback ?? null : this.props.children
  }
}
