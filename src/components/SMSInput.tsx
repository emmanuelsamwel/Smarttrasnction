import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Plus, Sparkles, Loader2 } from 'lucide-react';
import { parseSms } from '@/lib/gemini';
import { db } from '@/lib/firebase';
import { collection, addDoc } from 'firebase/firestore';
import { toast } from 'sonner';
import { translations, Language } from '@/lib/translations';

interface SMSInputProps {
  userId: string;
  language: Language;
}

export default function SMSInput({ userId, language }: SMSInputProps) {
  const t = translations[language];
  const [open, setOpen] = useState(false);
  const [smsText, setSmsText] = useState('');
  const [parsing, setParsing] = useState(false);

  const handleParse = async () => {
    if (!smsText.trim()) return;
    
    setParsing(true);
    try {
      const result = await parseSms(smsText);
      if (result) {
        const transactionData = {
          ...result,
          userId,
          rawSms: smsText,
          timestamp: result.timestamp || new Date().toISOString()
        };
        
        await addDoc(collection(db, 'transactions'), transactionData);
        toast.success(t.txAdded);
        setSmsText('');
        setOpen(false);
      } else {
        toast.error(t.extractError);
      }
    } catch (error) {
      console.error("Parsing error:", error);
      toast.error(t.parseError);
    } finally {
      setParsing(false);
    }
  };

  const sampleSms = [
    "Confirmed. You have received Ksh 5,000.00 from JOHN DOE 0712345678 on 15/4/26 at 10:30 AM. New M-PESA balance is Ksh 12,450.00. Transaction ID: RJK92L0P1.",
    "Halopesa: Umepokea TZS 50,000 kutoka kwa 255712345678 - EMMA SAM. Salio lako jipya ni TZS 150,000. Kumbukumbu: 99887766.",
    "CRDB Bank: Acc 123***456. Your account has been credited with TZS 200,000.00 from SALARY. New Balance: TZS 1,250,000.00. 15-Apr-2026.",
    "Mixby Yas: Transaction of TZS 15,000 to MERCHANT_XYZ successful. New balance: TZS 5,000. Ref: MBY12345."
  ];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="flex items-center gap-2 rounded-full shadow-lg shadow-neutral-200">
          <Plus className="h-4 w-4" />
          {t.addTransaction}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-500" />
            {t.aiParser}
          </DialogTitle>
          <DialogDescription className="text-rose-600 font-medium">
            {t.smsPrivacy}
          </DialogDescription>
          <DialogDescription>
            {t.smsInstruction}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <Textarea
            placeholder={t.pasteSms}
            className="min-h-[150px] resize-none"
            value={smsText}
            onChange={(e) => setSmsText(e.target.value)}
          />
          <div className="flex flex-col gap-2">
            <p className="text-xs font-medium text-neutral-500">{t.trySample}</p>
            <div className="flex flex-wrap gap-2">
              {sampleSms.map((sample, i) => (
                <button
                  key={i}
                  onClick={() => setSmsText(sample)}
                  className="rounded-md bg-neutral-100 px-2 py-1 text-[10px] text-neutral-600 hover:bg-neutral-200"
                >
                  {t.sample} {i + 1}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={() => setOpen(false)}>{t.cancel}</Button>
          <Button onClick={handleParse} disabled={parsing || !smsText.trim()}>
            {parsing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t.processing}
              </>
            ) : (
              t.processSms
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
