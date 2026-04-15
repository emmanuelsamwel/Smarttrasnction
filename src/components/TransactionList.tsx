import { Transaction } from '@/types';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { ArrowUpRight, ArrowDownLeft, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useState } from 'react';
import { translations, Language } from '@/lib/translations';

interface TransactionListProps {
  transactions: Transaction[];
  currency: string;
  language: Language;
}

export default function TransactionList({ transactions, currency, language }: TransactionListProps) {
  const t_ui = translations[language];
  const [search, setSearch] = useState('');

  const filteredTransactions = transactions.filter(t => 
    t.senderRecipient.toLowerCase().includes(search.toLowerCase()) ||
    t.service.toLowerCase().includes(search.toLowerCase()) ||
    t.transactionId.toLowerCase().includes(search.toLowerCase())
  );

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      maximumFractionDigits: 0
    }).format(val);
  };

  const getTypeBadge = (type: string) => {
    const label = type === 'received' || type === 'deposit' ? t_ui.income : t_ui.expense;
    switch (type) {
      case 'received':
      case 'deposit':
        return <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-none">{label}</Badge>;
      case 'sent':
      case 'payment':
        return <Badge className="bg-rose-100 text-rose-700 hover:bg-rose-100 border-none">{label}</Badge>;
      case 'withdrawal':
        return <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100 border-none">{type}</Badge>;
      default:
        return <Badge variant="outline">{type}</Badge>;
    }
  };

  return (
    <Card className="border-none shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg font-semibold">{t_ui.transactionHistory}</CardTitle>
        <div className="relative w-64">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-neutral-400" />
          <Input 
            placeholder={t_ui.search} 
            className="pl-8" 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border border-neutral-100">
          <Table>
            <TableHeader>
              <TableRow className="bg-neutral-50/50">
                <TableHead className="w-[100px]">{t_ui.date}</TableHead>
                <TableHead>{t_ui.description}</TableHead>
                <TableHead>{t_ui.type}</TableHead>
                <TableHead>{t_ui.description}</TableHead>
                <TableHead className="text-right">{t_ui.amount}</TableHead>
                <TableHead className="text-right">{t_ui.balance}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTransactions.length > 0 ? (
                filteredTransactions.map((t) => (
                  <TableRow key={t.id} className="hover:bg-neutral-50/30 transition-colors">
                    <TableCell className="font-medium">
                      {format(new Date(t.timestamp), 'MMM dd, HH:mm')}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">{t.service}</span>
                        <span className="text-[10px] text-neutral-400 font-mono">{t.transactionId}</span>
                      </div>
                    </TableCell>
                    <TableCell>{getTypeBadge(t.type)}</TableCell>
                    <TableCell className="text-neutral-600">{t.senderRecipient}</TableCell>
                    <TableCell className="text-right">
                      <div className={`flex items-center justify-end gap-1 font-semibold ${
                        t.type === 'received' || t.type === 'deposit' ? 'text-emerald-600' : 'text-rose-600'
                      }`}>
                        {t.type === 'received' || t.type === 'deposit' ? (
                          <ArrowUpRight className="h-3 w-3" />
                        ) : (
                          <ArrowDownLeft className="h-3 w-3" />
                        )}
                        {formatCurrency(t.amount)}
                      </div>
                    </TableCell>
                    <TableCell className="text-right text-neutral-500 font-medium">
                      {formatCurrency(t.balance)}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center text-neutral-400">
                    {t_ui.noData}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
