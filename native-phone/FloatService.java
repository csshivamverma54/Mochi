package codes.nexoraai.mochi;
import android.app.*;
import android.content.Intent;
import android.graphics.*;
import android.os.*;
import android.view.*;
import android.widget.*;
import android.util.Base64;
import android.animation.ObjectAnimator;

public class FloatService extends Service {
    static volatile boolean active;
    private WindowManager wm;
    private WindowManager.LayoutParams params;
    private FrameLayout bubble;
    private ObjectAnimator animation;
    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    public IBinder onBind(Intent i){return null;}
    private Intent launch(){return new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP);}
    public int onStartCommand(Intent intent,int flags,int startId){
        if(intent==null||"STOP".equals(intent.getAction())){stopSelf();return START_NOT_STICKY;}
        try{
            NotificationManager manager=getSystemService(NotificationManager.class);
            String channel="mochi_float";
            if(Build.VERSION.SDK_INT>=26)manager.createNotificationChannel(new NotificationChannel(channel,"Floating Mochi",NotificationManager.IMPORTANCE_LOW));
            Notification.Builder n=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,channel):new Notification.Builder(this);
            PendingIntent close=PendingIntent.getService(this,1,new Intent(this,FloatService.class).setAction("STOP"),PendingIntent.FLAG_IMMUTABLE);
            startForeground(8127,n.setContentTitle("Mochi is floating").setContentText("Tap to return to Mochi").setSmallIcon(android.R.drawable.ic_dialog_info)
                .setOngoing(true).setContentIntent(PendingIntent.getActivity(this,2,launch(),PendingIntent.FLAG_IMMUTABLE))
                .addAction(android.R.drawable.ic_menu_close_clear_cancel,"Stop",close).build());
            if(bubble!=null)return START_NOT_STICKY;
            wm=getSystemService(WindowManager.class);
            bubble=new FrameLayout(this);
            ImageView face=new ImageView(this);
            face.setImageResource(getApplicationInfo().icon);
            String source=intent.getStringExtra("image");
            if(source!=null&&!source.isEmpty()){
                byte[] bytes=Base64.decode(source,Base64.DEFAULT);
                Bitmap image=BitmapFactory.decodeByteArray(bytes,0,bytes.length);
                if(image!=null)face.setImageBitmap(image);
            }
            bubble.addView(face,new FrameLayout.LayoutParams(dp(84),dp(84),Gravity.CENTER));
            if(intent.getBooleanExtra("motion",true)){
                animation=ObjectAnimator.ofFloat(face,"translationY",-dp(3),dp(3));
                animation.setDuration(1500);animation.setRepeatMode(ObjectAnimator.REVERSE);animation.setRepeatCount(ObjectAnimator.INFINITE);animation.start();
            }
            TextView x=new TextView(this);
            x.setText("×");x.setGravity(Gravity.CENTER);x.setTextColor(Color.WHITE);x.setTextSize(18);
            x.setContentDescription("Stop floating Mochi");
            android.graphics.drawable.GradientDrawable bg=new android.graphics.drawable.GradientDrawable();
            bg.setShape(android.graphics.drawable.GradientDrawable.OVAL);bg.setColor(0xdd153136);x.setBackground(bg);
            bubble.addView(x,new FrameLayout.LayoutParams(dp(26),dp(26),Gravity.TOP|Gravity.RIGHT));
            x.setOnClickListener(v->stopSelf());
            params=new WindowManager.LayoutParams(dp(98),dp(98),Build.VERSION.SDK_INT>=26?WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY:WindowManager.LayoutParams.TYPE_PHONE,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE|WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,PixelFormat.TRANSLUCENT);
            params.gravity=Gravity.TOP|Gravity.LEFT;params.x=dp(12);params.y=dp(160);
            face.setContentDescription("Give Mochi a command");
            face.setOnClickListener(v->{try{startActivity(new Intent(this,CommandActivity.class)
                .putExtra("floating",true).putExtra("language",intent.getStringExtra("language"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP));}
                catch(RuntimeException e){Toast.makeText(this,"Open Mochi and restart Float.",Toast.LENGTH_SHORT).show();}
            });
            face.setOnTouchListener(new View.OnTouchListener(){
                float startX,startY;int px,py;boolean moved;
                public boolean onTouch(View v,MotionEvent e){
                    float dx=e.getRawX()-startX,dy=e.getRawY()-startY;
                    switch(e.getActionMasked()){
                        case MotionEvent.ACTION_DOWN:startX=e.getRawX();startY=e.getRawY();px=params.x;py=params.y;moved=false;break;
                        case MotionEvent.ACTION_MOVE:
                            if(Math.hypot(dx,dy)>dp(5))moved=true;
                            if(moved){
                                params.x=Math.max(0,Math.min(px+(int)dx,getResources().getDisplayMetrics().widthPixels-params.width));
                                params.y=Math.max(0,Math.min(py+(int)dy,getResources().getDisplayMetrics().heightPixels-params.height));
                                updatePosition();
                            }break;
                        case MotionEvent.ACTION_UP:if(!moved)v.performClick();break;
                    }
                    return true;
                }
            });
            wm.addView(bubble,params);active=true;
        }catch(RuntimeException e){android.util.Log.e("MochiFloat","Could not start overlay",e);stopSelf();}
        return START_NOT_STICKY;
    }
    private void updatePosition(){
        if(bubble==null||!bubble.isAttachedToWindow())return;
        try{wm.updateViewLayout(bubble,params);}
        catch(IllegalArgumentException|SecurityException e){stopSelf();}
    }
    @Override public void onConfigurationChanged(android.content.res.Configuration config){
        super.onConfigurationChanged(config);
        if(params==null)return;
        params.x=Math.max(0,Math.min(params.x,getResources().getDisplayMetrics().widthPixels-params.width));
        params.y=Math.max(0,Math.min(params.y,getResources().getDisplayMetrics().heightPixels-params.height));
        updatePosition();
    }
    public void onDestroy(){
        active=false;
        if(animation!=null)animation.cancel();
        try{if(bubble!=null&&bubble.isAttachedToWindow())wm.removeView(bubble);}catch(IllegalArgumentException detached){android.util.Log.d("MochiFloat","Overlay already detached",detached);}
        stopForeground(true);super.onDestroy();
    }
}
