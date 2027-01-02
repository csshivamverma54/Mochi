package codes.nexoraai.mochi;
import android.app.Activity;
import android.widget.*;
import android.os.Bundle;

public class Practice extends Activity {
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        LinearLayout box=new LinearLayout(this);
        getWindow().setTitle("Mochi practice");
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(48,120,48,48);
        TextView title=new TextView(this);
        title.setText("Mochi practice");title.setTextSize(26);
        box.addView(title);
        TextView tip=new TextView(this);
        tip.setText("Tap floating Mochi, then choose Demo. Watch the steps here. Press Back to return.");
        box.addView(tip);
        EditText field=new EditText(this);field.setHint("Practice text");field.setSingleLine(true);
        box.addView(field);
        Button button=new Button(this);button.setText("Preview");button.setAllCaps(false);box.addView(button);
        TextView output=new TextView(this);output.setTextSize(22);box.addView(output);
        button.setOnClickListener(v->output.setText("Result "+field.getText()));
        setContentView(box);
    }
}
