import { Component } from 'react'

// Without this, one unexpected error would leave the customer with a blank page.
export default class Crash extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="section empty">
        <h1>Something went wrong</h1>
        <p>Your bag is saved. Reload the page to carry on.</p>
        <button className="button" type="button" onClick={() => window.location.reload()}>Reload</button>
      </main>
    )
  }
}
