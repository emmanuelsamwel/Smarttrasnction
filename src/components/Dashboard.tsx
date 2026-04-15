import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Transaction } from '@/types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';
import { ArrowUpRight, ArrowDownLeft, Wallet, TrendingUp, CreditCard } from 'lucide-react';
import { format, startOfMonth, endOfMonth, isWithinInterval, subMonths, startOfDay, endOfDay } from 'date-fns';
import { translations, Language } from '@/lib/translations';

interface DashboardProps {
  transactions: Transaction[];
  currency: string;
  language: Language;
}

export default function Dashboard({ transactions, currency, language }: DashboardProps) {
  const t = translations[language];
  const stats = useMemo(() => {
    const now = new Date();
    const thisMonth = { start: startOfMonth(now), end: endOfMonth(now) };
    
    const monthlyIncome = transactions
      .filter(t => (t.type === 'received' || t.type === 'deposit') && isWithinInterval(new Date(t.timestamp), thisMonth))
      .reduce((acc, t) => acc + t.amount, 0);
      
    const monthlyExpense = transactions
      .filter(t => (t.type === 'sent' || t.type === 'withdrawal' || t.type === 'payment') && isWithinInterval(new Date(t.timestamp), thisMonth))
      .reduce((acc, t) => acc + t.amount, 0);

    const totalBalance = transactions.length > 0 ? transactions[0].balance : 0;

    return { monthlyIncome, monthlyExpense, totalBalance };
  }, [transactions]);

  const chartData = useMemo(() => {
    // Last 7 days activity
    const last7Days = Array.from({ length: 7 }).map((_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - i));
      const dayStart = startOfDay(date);
      const dayEnd = endOfDay(date);
      
      const income = transactions
        .filter(t => (t.type === 'received' || t.type === 'deposit') && isWithinInterval(new Date(t.timestamp), { start: dayStart, end: dayEnd }))
        .reduce((acc, t) => acc + t.amount, 0);
        
      const expense = transactions
        .filter(t => (t.type === 'sent' || t.type === 'withdrawal' || t.type === 'payment') && isWithinInterval(new Date(t.timestamp), { start: dayStart, end: dayEnd }))
        .reduce((acc, t) => acc + t.amount, 0);

      return {
        name: format(date, 'EEE'),
        income,
        expense
      };
    });
    return last7Days;
  }, [transactions]);

  const typeData = useMemo(() => {
    const types = ['sent', 'received', 'withdrawal', 'deposit', 'payment'];
    return types.map(type => ({
      name: type.charAt(0).toUpperCase() + type.slice(1),
      value: transactions.filter(t => t.type === type).reduce((acc, t) => acc + t.amount, 0)
    })).filter(d => d.value > 0);
  }, [transactions]);

  const COLORS = ['#10b981', '#ef4444', '#3b82f6', '#f59e0b', '#8b5cf6'];

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      maximumFractionDigits: 0
    }).format(val);
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-none shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-neutral-500">{t.totalBalance}</CardTitle>
            <Wallet className="h-4 w-4 text-neutral-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(stats.totalBalance)}</div>
            <p className="text-xs text-neutral-500 mt-1">{t.currentStatus}</p>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-neutral-500">{t.monthlyIncome}</CardTitle>
            <ArrowUpRight className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">+{formatCurrency(stats.monthlyIncome)}</div>
            <p className="text-xs text-neutral-500 mt-1">{t.forMonth} {format(new Date(), 'MMMM')}</p>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-neutral-500">{t.monthlyExpenses}</CardTitle>
            <ArrowDownLeft className="h-4 w-4 text-rose-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-rose-600">-{formatCurrency(stats.monthlyExpense)}</div>
            <p className="text-xs text-neutral-500 mt-1">{t.forMonth} {format(new Date(), 'MMMM')}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4 border-none shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg font-semibold">{t.weeklyActivity}</CardTitle>
          </CardHeader>
          <CardContent className="pl-2">
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis 
                    dataKey="name" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 12, fill: '#888' }} 
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 12, fill: '#888' }}
                    tickFormatter={(val) => `${val / 1000}k`}
                  />
                  <Tooltip 
                    cursor={{ fill: '#f8f8f8' }}
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                  />
                  <Bar dataKey="income" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expense" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="col-span-3 border-none shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg font-semibold">{t.spendingByType}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full">
              {typeData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={typeData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {typeData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-neutral-400">
                  {t.noData}
                </div>
              )}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {typeData.map((entry, index) => (
                <div key={entry.name} className="flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                  <span className="text-xs text-neutral-600">{entry.name}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
