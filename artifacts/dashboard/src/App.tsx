import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Home from "@/pages/home";
import MessagesPage from "@/pages/messages";
import TeachersPage from "@/pages/teachers";
import TasksPage from "@/pages/tasks";
import SchedulePage from "@/pages/schedule";
import WorkloadPage from "@/pages/workload";
import StaffSchedulePage from "@/pages/staff-schedule";
import RagPage from "@/pages/rag";
import ERPSchedulePage from "@/pages/erp-schedule";
import CanteenPage from "@/pages/canteen";

const queryClient = new QueryClient();

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/messages" component={MessagesPage} />
      <Route path="/teachers" component={TeachersPage} />
      <Route path="/tasks" component={TasksPage} />
      <Route path="/schedule" component={SchedulePage} />
      <Route path="/workload" component={WorkloadPage} />
      <Route path="/staff-schedule" component={StaffSchedulePage} />
      <Route path="/rag" component={RagPage} />
      <Route path="/erp-schedule" component={ERPSchedulePage} />
      <Route path="/canteen" component={CanteenPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
