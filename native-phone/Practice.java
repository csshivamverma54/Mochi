package codes.nexoraai.mochi;
import android.app.Activity;
import android.widget.*;
import android.os.Bundle;

public class Practice extends Activity {
    private EditText field;
    private TextView output;
    @Override protected void onSaveInstanceState(Bundle out){
        super.onSaveInstanceState(out);
        out.putString("draft",field.getText().toString());
        out.putString("preview",output.getText().toString());
    }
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
        field=new EditText(this);field.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(8192)});field.setHint("Practice text");field.setSingleLine(true);
        box.addView(field);
        Button button=new Button(this);button.setText("Preview");button.setAllCaps(false);box.addView(button);
        output=new TextView(this);output.setTextSize(22);box.addView(output);
        button.setOnClickListener(v->output.setText("Result "+field.getText()));
        if(state!=null){
            field.setText(state.getString("draft",""));
            output.setText(state.getString("preview",""));
        }
        setContentView(box);
    }
}
