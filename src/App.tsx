import { LabProvider } from '@/lab/lab-state'
import { LabWidget } from '@/lab/LabWidget'
import { Toaster } from '@/components/ui/toast'
import { Shell } from '@/app/Shell'
import { CalculatorPage } from '@/features/calculator/CalculatorPage'

/**
 * Одна адреса, один екран: вкладка «Калькулятор лісів» в оболонці CRM.
 * Варіант, сцена і роль живуть у query-рядку, тож роутер не потрібен.
 */
export default function App() {
  return (
    <LabProvider>
      <Shell>
        <CalculatorPage />
      </Shell>
      <LabWidget />
      <Toaster />
    </LabProvider>
  )
}
