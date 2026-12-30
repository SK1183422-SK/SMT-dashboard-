// The temporary challenge stays in this closure. No key or setup secret in URLs or storage.
function factorForm({challenge,setup}){
 login()
 const box=document.querySelector('.login-box'),form=box.querySelector('form')
 box.querySelector('h2').textContent=setup?'Set up two-step sign-in':'Verify your sign-in'
 box.querySelector('p').textContent=setup?'In your authenticator app, add a time-based account for SMT Studio. Enter this setup key, then type the six-digit code.':'Enter the current six-digit SMT Studio code from your authenticator app.'
 form.id='verify-factor'
 form.innerHTML=(setup?'<label>Private setup key<input readonly autocomplete="off"></label>':'')+
 '<label>Authenticator code<input name="otp" required inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code"></label>'+
 '<button class="primary wide" type="submit">Verify and open dashboard</button><div class="error" role="alert"></div>'
 if(setup)form.querySelector('[readonly]').value=setup
 box.querySelector('small').innerHTML='Keep your authenticator private. <a href="/">Start over with a new key</a>'
 form.addEventListener('submit',async event=>{
   event.stopPropagation()
   event.preventDefault()
   const button=form.querySelector('button')
   button.disabled=true
   try{await enter(challenge,form.elements.otp.value)}
   catch(err){form.querySelector('.error').textContent=err.message;form.elements.otp.select()}
   finally{button.disabled=false}
 })
 form.elements.otp.focus()
}
