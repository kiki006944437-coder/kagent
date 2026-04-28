import { Component } from "react";
import { Button, Result } from "antd";

interface Props { children: React.ReactNode }
interface State { error: Error | null }

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <Result
          status="error"
          title="Something went wrong"
          subTitle={this.state.error.message}
          extra={
            <Button type="primary" onClick={() => { this.setState({ error: null }); window.location.reload(); }}>
              Reload Page
            </Button>
          }
        />
      );
    }
    return this.props.children;
  }
}
